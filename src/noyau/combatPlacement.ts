/**
 * Gestes de PLACEMENT en combat qui écrivent la bataille ou la scène et émettent sur le bus : dégagement des plus
 * petits, retrait d'entités, traversée de zones, et la prévision du recul d'une arme Perturbante. La géométrie
 * qu'ils lisent vit dans `combatGeometry.ts`.
 */
import { surfaceDAtterrissage } from './monde/escalade';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { echelleDesDeplacementsSubis } from '../engine/trauma';
import type { Combatant } from '../engine/types';
import {
  Scene,
  hauteurDe,
  heightAt,
} from './monde/scene';
import { sansLesEntites } from './monde/sceneDeLaPartie';
import { terrainEntree } from './monde/terrain';
import { jouerLesDeclencheursDuCombat } from './effets/declencheurs';
import { entreesDeLEmission } from './effets/journal';
import { openWaterExposure } from './effets/exposition';
import { ouvrirChute } from './effets/ops';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { mouvementDeVol } from '../engine/encumbrance';
import { gradeBetween } from './monde/relief';
import { Pt, coteTenu, footFits, pointDeCase, tientEn } from './monde/path';
import { pushAway, sensDepuis } from './monde/projection';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { casesDansLaPorteeSansPlancher, chebyshev, distanceEntre } from '../engine/grid';
import {
  coteEntier,
  coteSerre,
  footprintTiles,
  occupiesTile,
  rayonDuCorps,
} from './monde/footprint';
import { acteursEnJeu, actorIn, corpsDuCouple, corpsEntraines, estSuspendu, inBattleId } from './monde/combatants';
import { emitCombatEvent } from './combatEvents';
import { sizeGap, tailleCourante } from '../engine/size';
import { catalogueDu } from '../engine/catalogueDu';
import { finDEffet, removeActiveEffects } from '../engine/conditions';
import { isOutOfAction } from '../engine/poseDesEtats';
import { chuteDe, type OpsCtx } from '../engine/ops/contexte';
import { requiredTerrains } from '../engine/ops/passifs';
import type { Applique } from '../engine/faits';
import {
  avecLesZonesPosees,
  barriereFranchie,
  poseurDeLaZone,
  priseDeLaTraversee,
  entreeDeZone,
  traverseeATest,
  sansLesVapeursChassees,
  zoneEpuisee,
  zonesEnJeu,
  type BattleZone,
} from './monde/zones';
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDeGeste } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { campOf } from '../engine/relations';
import { journaliser } from './combatLog';
import { bus, EVT } from './bus';
import { pruneSeatAssignments } from './monde/seating';
import {
  combatantsWithinRadius,
  largeurDeLEtendue,
  moveEnv,
  occupied,
  premiereCaseEnAnneaux,
  corpsEnPlace,
  placesEnCercles,
  seChevauchent,
} from './monde/combatGeometry';
import { trajetSubi } from './monde/lineOfSight';
import { jouerLaPriseDeZone } from './combat/testsSubis';
import { franchirLesAuras } from './combat/entreeDansLAura';
import { signalerLesMatieres } from './metauxEtGemmes';
import { toucherQuiEntre } from './combat/vortex';
import { normaliserLesAppuis } from './monde/poseDuDecor';
import { poseEn, serreEn } from './monde/poseDuCorps';
import { placeCombatant, placerLeCouple, terrainSousLeCorps } from './monde/spawn';
import { casesParcourues, combatGeomOf, corpsQuiPorte, corpsQuiRecule, mountMovement, mountOf } from './mount';
import { vehiculeDeBord } from './monde/shipPostes';
import { registreAvecLesFiches } from './monde/sceneNpc';
import { garanti } from '../lib/garanti';
import { estEntiteDeNavire } from './planDeNavire';
import { sceneAuxNavires } from './monde/sceneInstance';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import { estDuBord, posteDuBord } from './registresDuBord';
import { rendreALEquipage } from './effets/equipage';
import { perdreUnHabitant } from './habitantsDeVille';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Perturbante : la poussée (`pushAway`) de `cible` et de son couple à l'opposé de l'attaquant, sur `metres` ramenés aux cases
 *  de la scène, sans la poser ; `bloque` quand elle s'arrête en deçà sans tomber. PUR. LDB 62 l.270-272 ; LDB 15 l.12 */
export function reculPerturbant(etat: { scene: Scene | null; battle: BattleState | null }, attacker: Combatant, cible: Combatant, metres: number, cat: Catalogue): ReturnType<typeof pushAway> & { bloque: boolean } | null {
  const { scene, battle } = etat;
  const target = battle && corpsQuiRecule(battle.combatants, cible, cat);
  if (!scene || !battle || !attacker.pos || !target?.pos) return null;
  const echelle = echelleDe(scene), cases = casesDansLaPorteeSansPlancher(metres * echelleDesDeplacementsSubis(target, cat), echelle);
  const recul = pushAway(scene, sensDepuis(attacker.pos, target.pos, echelle), target.pos, cases, moveEnv(scene, battle, target, cat), cat);
  return { ...recul, bloque: recul.chute === undefined && recul.pushed < cases };
}

export const rayonDe = (scene: Scene, c: Combatant, cat: Catalogue) => rayonDuCorps(c, sceneMetresPerTile(scene), cat);
/** `mover` dégage-t-il de son chemin `c`, de Taille strictement inférieure ? LDB 85 l.373-374 */
const degageDeSonChemin = (mover: Combatant, c: Combatant, cat: Catalogue): boolean => sizeGap(tailleCourante(c), tailleCourante(mover), cat) < 0;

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
  if (!battle || !scene || !mover.pos) return false;
  const cat = catalogueDu(get());
  let moved = false;
  for (const c of battle.combatants) {
    if (c.id === mover.id || c.mountId || estSuspendu(c) || isOutOfAction(c, cat) || !c.pos) continue; // un cavalier suit sa monture, LDB 14 l.177
    if (vehiculeDeBord(battle.combatants, c, cat)) continue;
    if (degageDeSonChemin(mover, c, cat) && degagerDeDessous(get, set, mover, c)) moved = true;
  }
  return moved;
}

/** Pose `c` et son couple à la case libre la plus proche (`caseLibreAutourDe`) quand il est sous l'empreinte de `mover`, les
 *  zones de son trajet traversées (`applyZoneCrossings`) ; rend `true` si déplacé. Mute sa `pos`, comme `displaceSmaller`. */
export function degagerDeDessous(get: Get, set: SetFn, mover: Combatant, c: Combatant): boolean {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene || !seChevauchent(scene, mover, c, cat)) return false;
  const libre = c.pos && caseLibreAutourDe(scene, battle, c, c.pos, cat);
  if (!c.pos || !libre) return false;
  const depart = { ...c.pos };
  placerLeCouple(battle, scene, c, libre, cat);
  applyZoneCrossings(get, set, c, depart, trajetSubi(scene, depart, libre));
  return true;
}

/** La place la plus proche de `centre`, à son étage, où le corps de `c` tient hors de tout autre (anneaux de 1 à 6, d'abord
 *  les cases qu'aucune falaise ne sépare de `centre`, `gradeBetween` ; au déplacement libre `placesEnCercles`) ; `undefined` si aucune. */
export function caseLibreAutourDe(scene: Scene, battle: BattleState, c: Combatant, centre: Pt, cat: Catalogue): Pt | undefined {
  if (scene.deplacement === 'libre') return placesEnCercles(scene, centre, [rayonDe(scene, c, cat)], corpsEnPlace(scene, battle.combatants, c.altitude, (o) => o.id !== c.id && o.id !== c.riderId, cat), cat)[0];
  const blocked = occupied(scene, battle, c.id, cat); // Taille de `c` non prise en compte ici ⇒ TOUTES les empreintes bloquent (placement)
  const z = centre.z ?? 0;
  const foot = coteEntier(c, cat), footSerre = coteSerre(c, sceneMetresPerTile(scene), cat);
  const tient = (x: number, y: number) => footFits(scene, x, y, z, { blocked, foot, footSerre }, cat);
  const pied = heightAt(scene, centre.x, centre.y, z);
  const p = premiereCaseEnAnneaux(centre, 1, 6, (x, y) => gradeBetween(pied, heightAt(scene, x, y, z)) !== 'cliff' && tient(x, y))
    ?? premiereCaseEnAnneaux(centre, 1, 6, tient);
  return p && pointDeCase(p.x, p.y, z);
}

/** Ceux que `c` et ce qu'il emmène trouveraient sous eux en arrivant en `pt`. */
export function occupantsDeLArrivee(scene: Scene, battle: BattleState, c: Combatant, pt: Pt, cat: Catalogue): Combatant[] {
  const couple = corpsEntraines(battle, c), pose = poseEn(scene, mountOf(battle, c) ?? c, pt, cat);
  return battle.combatants.filter((o) => o.pos && !couple.includes(o) && !estSuspendu(o) && !isOutOfAction(o, cat) && seChevauchent(scene, pose, o, cat));
}
/** Où `c` se pose en arrivant en `pt` : là, ou à la case libre la plus proche quand le sol n'y porte pas son corps, ou que s'y
 *  tient un autre qu'il ne dégage pas de son chemin. LDB 85 l.374 ; LDB 15 l.12 */
export function placeDArrivee(scene: Scene, battle: BattleState, c: Combatant, pt: Pt, cat: Catalogue): Pt {
  const geom = mountOf(battle, c) ?? c;
  const auSol = tientEn(scene, pt, { ...moveEnv(scene, battle, geom, cat), blocked: new Set(), noStop: undefined, corps: undefined, corpsTraverses: undefined }, cat);
  return ((!auSol || occupantsDeLArrivee(scene, battle, c, pt, cat).some((o) => !degageDeSonChemin(geom, o, cat))) && caseLibreAutourDe(scene, battle, geom, pt, cat)) || pt;
}

/** Attire au-dessus de lui (`ActiveEffect.suspendu`) chaque combattant que l'un de `battle` retient depuis le Round précédent.
 *  VDM 27 l.65 */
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

/** Pose `c`, que `porteur` ne tient plus au-dessus de lui, à la case libre la plus proche de lui, ou de celle où il resurgira. VDM 27 l.65 */
export function reposerLeSuspendu(battle: BattleState, scene: Scene, c: Combatant, porteur: Combatant, cat: Catalogue): void {
  const centre = porteur.pos ?? battle.zones?.find(({ arrivee }) => arrivee && corpsDuCouple(battle, porteur).some((k) => k.id === arrivee.id))?.tiles[0];
  if (!centre) return;
  placerLeCouple(battle, scene, c, caseLibreAutourDe(scene, battle, c, centre, cat) ?? c.pos ?? centre, cat);
}

/** L'ancre (coin NO) la plus proche de `corps` d'où il tient (`footFits`, sous `moveEnv`) en couvrant
 *  la case `libere`, au déplacement libre `placesEnCercles` ; `undefined` si aucune : un grand corps ne sort pas du plateau en prenant la case d'une cible tuée.
 *  LDB 14 l.9 ; LDB 15 l.12 */
export function ancreSurLaCaseLiberee(scene: Scene, battle: BattleState, corps: Combatant, libere: Pt, cat: Catalogue): Pt | undefined {
  const env = moveEnv(scene, battle, corps, cat);
  const { foot = 1, corps: autres = [] } = env;
  if (scene.deplacement === 'libre') return placesEnCercles(scene, libere, [rayonDe(scene, corps, cat)], autres, cat)[0];
  const z = libere.z ?? 0;
  const depart = corps.pos ?? libere;
  const ecart = (p: Pt) => chebyshev(p, depart);
  return footprintTiles({ x: 0, y: 0 }, foot)
    .map((d) => pointDeCase(libere.x - d.x, libere.y - d.y, z))
    .filter((p) => footFits(scene, p.x, p.y, z, env, cat) && occupiesTile(p, coteTenu(scene, p, env, cat)!, libere.x, libere.y))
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
 *  que lit `ficheGardee`. Un PNJ mort quitte sa scène (`retirerDeSaScene`) et sa ville (`perdreUnHabitant`). Un membre du bord revient à son registre
 *  (`rendreALEquipage`), les postes de tous lus avant qu'aucun ne change.
 *  Un PNJ Inconscient reste, ses États courent. LDB 40 l.72 ; LDB 18 l.15 ; #5350 */
export function garderLesFichesDesPnj(get: Get, set: SetFn, fiches: readonly Combatant[], sceneId = get().scene?.id): void {
  if (sceneId === undefined) return;
  const duBord = fiches.flatMap((c) => (estDuBord(c.id) ? [{ c, poste: garanti(posteDuBord(get(), c.id), c.id, 'poste du bord') }] : []));
  for (const { c, poste } of duBord) get().ecrireAuJournal(rendreALEquipage(get, set, structuredClone(c), poste));
  const siens = fiches.filter((c) => !estDuBord(c.id));
  const mortes = siens.filter((c) => c.dead).map((c) => c.id);
  const gardees = siens.filter((c) => !c.dead);
  if (gardees.length) {
    set({
      fichesDesPnj: registreAvecLesFiches(get().fichesDesPnj, sceneId, gardees),
      pnjsHeberges: get().pnjsHeberges.map((h) => (h.sceneId === sceneId ? { ...h, fiche: gardees.find((c) => c.id === h.fiche.id) ?? h.fiche } : h)),
    });
  }
  for (const id of mortes) perdreUnHabitant(get, set, id, sceneId);
  retirerDeSaScene(get, set, sceneId, mortes);
}

/** Les entités `ids` retirées de la scène `sceneId`, courante (`removeEntities`) ou quittée (`retirerDeLaSceneQuittee`). #5350 */
export function retirerDeSaScene(get: Get, set: SetFn, sceneId: string, ids: string[]): void {
  if (sceneId === get().scene?.id) removeEntities(get, set, ids);
  else retirerDeLaSceneQuittee(get, set, sceneId, ids);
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
 *  de `c`, sa fiche gardée sous la scène `sceneId`, exigée pour l'héberger (`pnjsHeberges`), ou à son poste s'il est du
 *  bord, jusqu'à `libererLesPnjsHeberges`. #5166 #5350 */
export function hebergerLePnjGarde(get: Get, set: SetFn, sceneId: string | undefined, c: Readonly<Combatant>): Combatant {
  const enJeu = actorIn(get(), c.id) ?? get().pnjsHeberges.find((h) => h.fiche.id === c.id && (h.sceneId === sceneId || estDuBord(c.id)))?.fiche;
  if (enJeu) return enJeu;
  const fiche = structuredClone(c) as Combatant, poste = posteDuBord(get(), c.id);
  set({ pnjsHeberges: [...get().pnjsHeberges, poste ? { poste, fiche } : { sceneId: garanti(sceneId, c.id, 'scène du PNJ hébergé'), fiche }] });
  return fiche;
}

/** Les acteurs en jeu que sont `cibles` : hors combat, chaque personne de la scène parmi elles y est hébergée (`hebergerLePnjGarde`). LDB 47 l.28 */
export function hebergerLesCibles(get: Get, set: SetFn, cibles: readonly Combatant[]): readonly Combatant[] {
  const { battle, scene } = get();
  if (battle || !scene) return cibles;
  return cibles.map((c) => (scene.entities.some((e) => e.kind === 'personnage' && e.id === c.id) ? hebergerLePnjGarde(get, set, scene.id, c) : c));
}

export function removeEntity(get: Get, set: SetFn, id: string) {
  removeEntities(get, set, [id]);
}


/** Lève de `mover`, à sa case, les effets dont l'aire (`ActiveEffect.aire`) ne le couvre plus. CRB 070 l.173 ; HEPG 46 l.243 */
export function quitterLesAires(get: Get, set: SetFn, mover: Combatant): void {
  const portes: Applique = [];
  const leves = removeActiveEffects(mover, (e) => !!e.aire && !combatantsWithinRadius(get().scene, e.aire, e.aire.altitude, e.aire.rayon, [mover], undefined, undefined, get().catalogue).length, portes, get().catalogue);
  if (leves.length) journaliser(get, set, [...leves.map((e) => finDEffet(mover, e)), ...portes], 'etat', { actorId: mover.id });
}

/** ÉMETTEUR UNIQUE d'`onDeplacement` : `mobile` et ceux qu'il mène (`enMarche`) viennent de se déplacer d'eux-mêmes, ou d'arriver
 *  hors combat en une scène, en un lieu ou sur une route. Rend si l'un de leurs effets a joué : le déplacement ne s'annule plus.
 *  LDB 48 l.645 ; VDM 39 l.275 ; ISS 11 l.61 */
export function emettreLeDeplacement(get: Get, set: SetFn, mobile: Combatant): boolean {
  let joues = 0;
  const lignes = entreesDeLEmission(get, set, (sink) => {
    joues = emitCombatEvent('onDeplacement', { get, set, battle: get().battle, self: mobile, audience: enMarche(get(), mobile), sink });
  });
  journaliser(get, set, lignes, 'etat', { actorId: mobile.id });
  return joues > 0;
}

/** Ceux que mène `mover` : son couple au combat, sinon les héros du groupe. */
const enMarche = (s: Jeu, mover: Combatant): Combatant[] =>
  s.battle ? corpsDuCouple(s.battle, mover) : s.party.filter((h) => !h.dead);

/** `mover`, au bout de `trajet`, a-t-il dépensé à son tour plus de la moitié de son Mouvement ? Hors combat, le groupe marche sans
 *  presser le pas. VDM 39 l.88-99 */
function passePlusDeLaMoitie({ battle, scene, catalogue }: Jeu & { catalogue: Catalogue }, mover: Combatant, trajet: readonly Pt[]): boolean {
  if (!battle || !corpsDuCouple(battle, mover).some((c) => c.id === battle.order[battle.turn])) return false;
  const echelle = echelleDe(scene), parcouru = trajet.slice(1).reduce((n, p, i) => n + distanceEntre(echelle, trajet[i], p), 0);
  return casesParcourues(battle) + parcouru > mountMovement(battle, mover, echelle, catalogue) / 2;
}

/** Traversée de zones persistantes au terme d'un déplacement : chacune prend une fois chaque corps du couple de `mover`, à
 *  l'empreinte de sa monture (`priseDeLaTraversee`, `combatGeomOf`), celles qu'un Test garde après les vortex où il entre
 *  (`toucherQuiEntre`) ; la Téléportation, qui est une apparition, n'en traverse aucune. Le lanceur se résout par `actorIn`
 *  (combat ou groupe) : mort ou inconscient, il reste le référent des formules. Parti de `depart`, il éprouve d'abord les barrières à
 *  Test de son trajet, une par une dans l'ordre où il les atteint, hors des `eprouvees` : le reste attend l'issue
 *  (`poursuivreLeFranchissement`). Les auras où il fait entrer, et les matières qu'une rune cherche (`signalerLesMatieres`), se jouent ensuite (`franchirLesAuras`),
 *  et, en combat, les déclencheurs de la scène que son camp y déclenche (`jouerLesDeclencheursDuCombat`).
 *  Rend si une barrière l'attend ou l'a jugé, ou si un déclencheur a joué. LDB 47 ; LDB 48 l.745 ; VDM 27 l.122-129 ; DPG 34 l.277 ; #211 */
export function applyZoneCrossings(get: Get, set: SetFn, mover: Combatant, depart: Pt, parcours: readonly Pt[], eprouvees: readonly string[] = []): boolean {
  const { battle, scene, catalogue: cat } = get();
  const couple = enMarche(get(), mover), porteur = (battle && mountOf(battle, mover)) ?? mover;
  const trajet = [depart, ...parcours].map((p) => ({ ...p, ...serreEn(scene, p, porteur, cat) })), path = trajet.slice(1);
  const corpsDe = (c: Combatant): Pick<Combatant, 'pos' | 'size' | 'footprint'> => (battle ? combatGeomOf(battle, c, cat) : { ...c, pos: get().partyPos });
  const [garde] = couple.flatMap((c) => zonesEnJeu(get(), cat).flatMap((z) => {
    const cle = `${z.id}:${c.id}`;
    const f = eprouvees.includes(cle) ? null : barriereFranchie(z, c, trajet, poseurDeLaZone(z, acteursEnJeu(get())), scene, cat, corpsDe(c));
    return f ? [{ ...f, cle }] : [];
  })).sort((a, b) => a.arret - b.arret);
  if (garde) {
    const { prise, arret, cle } = garde;
    const franchissement = { mobile: mover.id, trajet, arret, eprouvees: [...eprouvees, cle] };
    journaliser(get, set, [], 'information', { extra: jouerLaPriseDeZone(get, set, { ...prise, ctx: { ...prise.ctx, franchissement } }) });
    return true;
  }
  franchirLesAuras(get, set, mover, depart, path);
  signalerLesMatieres(get, set, { mobile: mover.id, depart, chemin: path });
  if (battle) for (const c of couple) quitterLesAires(get, set, c);
  const presse = passePlusDeLaMoitie(get(), mover, trajet);
  const traverser = (gardees: boolean): void => {
    for (const c of couple) for (const z of zonesEnJeu(get(), cat)) {
      if (traverseeATest(z) !== gardees || (z.franchitAuDelaDe && !presse)) continue;
      const prise = priseDeLaTraversee(z, c, path, (id) => actorIn(get(), id), get().scene, get().catalogue, corpsDe(c), depart);
      if (!prise) continue;
      journaliser(get, set, [], 'information', { extra: jouerLaPriseDeZone(get, set, prise) });
      bus.emit(EVT.SCENE_DIRTY);
    }
  };
  traverser(false);
  if (battle) toucherQuiEntre(get, set, mover, path);
  traverser(true);
  return (!!battle && jouerLesDeclencheursDuCombat(get, set, mover, corpsDe(mover), trajet)) || eprouvees.length > 0;
}

/** Le corps qui porte `c` (`corpsQuiPorte`) peut-il voler (`mouvementDeVol`) : sans sol sous lui, il se pose au lieu de
 *  tomber. LDB 85 l.433-435 ; CRB 115 l.108 */
export const peutSePoser = ({ battle, catalogue }: Pick<Jeu, 'battle'> & CatalogueDeLaPartie, c: Combatant): boolean =>
  mouvementDeVol(battle ? corpsQuiPorte(battle.combatants, c, catalogue) : c, catalogue) !== null;

/** La surface où se pose qui perd l'appui de la case `de` de la scène `avant`, lue dans `apres`, et la hauteur perdue en mètres ;
 *  `sansSurface` : rien de praticable n'est dessous, il gît à la couche de base. AA 77 l.33 ; LDB 15 l.80 */
export function sousLAppui(avant: Scene, apres: Scene, de: Pt, cat: Catalogue): { to: Pt; metres: number; sansSurface: boolean } {
  const depart = heightAt(avant, de.x, de.y, de.z ?? 0);
  const sol = surfaceDAtterrissage(apres, de.x, de.y, depart, 'chute', undefined, cat);
  return sol.kind === 'surface'
    ? { to: sol.to, metres: depart - sol.hauteur, sansSurface: false }
    : { to: { x: de.x, y: de.y, z: 0 }, metres: Math.max(0, depart - heightAt(apres, de.x, de.y, 0)), sansSurface: true };
}

/** `c` quitte ce qui le porte pour la surface d'en dessous ; rend la hauteur de sa chute, 0 s'il se pose (`peutSePoser`).
 *  AA 77 l.33 ; LDB 85 l.433-435 */
export function quitterSonAppui(get: Get, c: Combatant): number {
  const { scene, catalogue: cat } = get();
  if (!scene || !c.pos) return 0;
  const { to, metres } = sousLAppui(scene, scene, c.pos, cat);
  if (metres <= 0) return 0;
  placeCombatant(c, scene, to, cat);
  bus.emit(EVT.SCENE_DIRTY);
  return peutSePoser(get(), c) ? 0 : metres;
}

/** Ouvre la chute de `c` sur `metres` (`ouvrirChute`), sauf quand il peut se poser (`peutSePoser`). LDB 15 l.80 */
export function tomberOuSePoser(get: Get, set: SetFn, c: Combatant, metres: number): void {
  if (!peutSePoser(get(), c)) ouvrirChute(get, set, c, metres);
}

/** Chacun de `corps`, à sa place `pos`, perd le sol que lui donnait la scène `avant` : il tombe de la hauteur perdue, ou s'immerge
 *  dans le terrain infranchissable qui la remplace. LDB 15 l.80 ; MSRC 53 l.7-9 ; VDM 27 l.78 */
export function subirLaPerteDuSol(get: Get, set: SetFn, avant: Scene, corps: readonly { c: Combatant; pos: Pt }[]): void {
  const { scene, battle, catalogue: cat } = get();
  if (!scene) return;
  const immerges: Combatant[] = [];
  for (const { c, pos } of corps) {
    if (c.dead) continue;
    if (battle && c.pos) placeCombatant(c, scene, c.pos, cat, battle);
    const perte = hauteurDe(avant, pos) - hauteurDe(scene, pos), sol = terrainSousLeCorps(scene, pos, cat);
    if (perte > 0) tomberOuSePoser(get, set, c, perte);
    if (sol !== terrainSousLeCorps(avant, pos, cat) && !terrainEntree(sol, cat)?.walkable && !requiredTerrains(c, cat, () => largeurDeLEtendue(scene, pos)).includes(sol)) immerges.push(c);
  }
  openWaterExposure(get, set, immerges, { mode: 'immersion' });
}

/** Écrit les zones en jeu (`zonesEnJeu`) : celles du combat, sinon celles que garde la scène, où le groupe que portait le sol d'une
 *  zone retirée le perd (`subirLaPerteDuSol`). */
export function ecrireLesZones(get: Get, set: SetFn, zones: BattleZone[]): void {
  const { battle, scene, party, partyPos } = get();
  if (battle) set({ battle: { ...battle, zones: sansLesVapeursChassees(zones, get().catalogue) } });
  else if (scene) {
    set({ scene: avecLesZonesPosees(scene, zones) });
    if (scene.zonesPosees?.some((z) => !zones.includes(z))) subirLaPerteDuSol(get, set, scene, party.map((c) => ({ c, pos: partyPos })));
  }
}

/** Dissipe les zones que la scène garde posées à leur échéance. LDB 47 l.15 */
export function purgerLesZonesPosees(get: Get, set: SetFn): void {
  const { battle, scene, gameTime } = get();
  const posees = battle ? [] : scene?.zonesPosees ?? [];
  const finies = posees.filter((z) => zoneEpuisee(z, gameTime));
  if (!finies.length) return;
  ecrireLesZones(get, set, posees.filter((z) => !finies.includes(z)));
  get().ecrireAuJournal(finies.map((z) => entreeDeZone(z, 'dissipee')));
  bus.emit(EVT.SCENE_DIRTY);
}

/** `corps` a traversé le piège `z` : `vu`, son camp le connaît ; sinon il l'a déclenché, le piège n'est plus et le couple reste à sa case.
 *  CRB 027 l.128-134 */
function traverserUnPiege(get: Get, set: SetFn, z: BattleZone, corps: Combatant, vu: boolean): void {
  const piege = z.piege!, [place] = z.tiles;
  journaliser(get, set, [entreeDeGeste({ id: corps.id, nom: nomDe(corps) }, { verbe: vu ? 'repererLePiege' : 'declencherLePiege', piege: dataLabel(z.label) })], 'information', { actorId: corps.id });
  ecrireLesZones(get, set, vu
    ? zonesEnJeu(get(), get().catalogue).map((x) => (x.id === z.id ? { ...x, piege: { ...piege, connus: [...new Set([...piege.connus, campOf(corps)])] } } : x))
    : zonesEnJeu(get(), get().catalogue).filter((x) => x.id !== z.id));
  const { battle, scene, catalogue: cat } = get(), de = corps.pos;
  if (!vu && battle && de && (de.x !== place.x || de.y !== place.y) && placerLeCouple(battle, scene, corps, place, cat))
    for (const { id } of corpsEntraines(battle, corps)) bus.emit(EVT.ANIM_MOVE, { id, path: [de, place] });
  bus.emit(EVT.SCENE_DIRTY);
}

/** Le Test d'une barrière de zone est jugé : `franchi`, le déplacement se poursuit ; sinon le couple revient au dernier point avant
 *  son bord ; ou celui de l'entrée d'une zone, dont l'échec y inscrit l'entrant (`BattleZone.pris`), ou d'un piège (`traverserUnPiege`). Les zones du trajet qu'il a fait le prennent alors (`applyZoneCrossings`). VDM 27 l.122-129 ; LDB 42 l.116 */
export function poursuivreLeFranchissement(get: Get, set: SetFn, franchissement: NonNullable<OpsCtx['franchissement']>, franchi: boolean): void {
  const { battle, scene, catalogue: cat } = get();
  if ('zone' in franchissement) {
    const { zone, entrant } = franchissement;
    const posee = zonesEnJeu(get(), cat).find((z) => z.id === zone), corps = actorIn(get(), entrant);
    if (posee?.piege) {
      if (corps) traverserUnPiege(get, set, posee, corps, franchi);
      return;
    }
    ecrireLesZones(get, set, zonesEnJeu(get(), cat).map((z) => (z.id !== zone ? z : { ...z, pris: [...(z.pris ?? []).filter((id) => id !== entrant), ...(franchi ? [] : [entrant])] })));
    return;
  }
  const { mobile, trajet, arret, eprouvees } = franchissement;
  const mover = actorIn(get(), mobile);
  if (!mover) return;
  const [depart, ...chemin] = franchi ? trajet : trajet.slice(0, arret + 1);
  if (!battle) {
    if (!franchi) set({ partyPos: trajet[arret] });
    bus.emit(EVT.SCENE_DIRTY);
  } else if (!franchi && placerLeCouple(battle, scene, mover, trajet[arret], cat)) {
    for (const { id } of corpsEntraines(battle, mover)) bus.emit(EVT.ANIM_MOVE, { id, path: [trajet[trajet.length - 1], trajet[arret]] });
    bus.emit(EVT.SCENE_DIRTY);
  }
  applyZoneCrossings(get, set, mover, depart, chemin, eprouvees);
}
