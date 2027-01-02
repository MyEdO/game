import { nomDe } from '../../engine/nom';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant } from '../../engine/types';
import { evDuGeste, journaliser } from '../combatLog';
import { mouvementImpose, refusDeLaMontureEmportee } from '../refusDuTour';
import { adversairesEngages } from './surnombre';
import { porteeDuContact } from '../monde/footprint';
import { isInanimate } from '../../engine/structures';
import { inBattleId, corpsDuCouple } from '../monde/combatants';
import { autourDe } from '../objectifDeBataille';
import { sceneZoneTiles } from '../monde/zones';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { rangeeDeDispersion } from '../../engine/scatter';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { type Scene } from '../monde/scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { mouvementDonne, mountOf, reserveDeCourse, movementRemaining } from '../mount';
import { distanceDeCombat } from '../monde/lineOfSight';
import { reachable, distancesDeMarcheVers, placesAPortee, tileKey, tileFromKey, arretSurLeChemin } from '../monde/path';
import { pushAway } from '../monde/projection';
import type { Pt } from '../monde/path';
import { casesDansLaPortee } from '../../engine/grid';
import { bus, EVT } from '../bus';
import { moveEnv } from '../monde/combatGeometry';
import { casesDuMouvement, tenantDeLObjetDuSort, milieuDuSort, cheminDuDeplacement } from './deplacement';
import { ouvrirLaDispersion, menerLeCouple } from './crochets';
import { checkBattleOver } from './finDeCombat';
import type { BattleState } from '../etatDeBataille';
import { isOutOfAction } from '../../engine/poseDesEtats';

/** Joue à l'ouverture de son tour le déplacement que son tour impose à `c` (`mouvementImpose`) : tout son Mouvement y passe.
 *  `errer` le mène dans une direction de la Dispersion, tirée à la porte des dés (`ouvrirLaDispersion`, `faireErrer`) ;
 *  `rejoindre`, à la case de sa Course (`reserveDeCourse`) la plus proche du contact de sa cible, ou du milieu du Sort (`milieuDuSort`) ;
 *  `fuir`, à celle qui l'est le moins du lanceur. Engagé, il ne bouge pas. LDB 15 l.43-49, l.68 ; VDM 51 l.107 ; VDM 69 l.40 ; PDTC 27 l.192 ; MSR 54 l.183 */
export function jouerLeMouvementImpose(get: Get, set: SetFn, c: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  const impose = battle && !isOutOfAction(c, cat) ? mouvementImpose(battle, c, cat) : undefined;
  if (!battle || !scene || !c.pos || !impose || refusDeLaMontureEmportee(battle, c, cat)) return;
  const cases = casesDuTour(battle, scene, c, impose.op.geste !== 'errer', cat);
  const metres = movementRemaining(battle, c, echelleDe(scene), cat) * sceneMetresPerTile(scene);
  set({ battle: { ...battle, ...mouvementDonne(scene, battle, c, cat), moveSnapshot: null } });
  if (!cases.size || adversairesEngages({ active: c, battle }, cat).length) return;
  journaliser(get, set, [], 'deplacement', { extra: [evDuGeste('deplacement', { id: c.id, nom: nomDe(c) }, { verbe: 'subirLeMouvement', source: impose.source })] });
  if (impose.op.geste === 'errer') {
    ouvrirLaDispersion(set, { depuis: { ...c.pos }, vers: { ...c.pos }, distance: { n: 0, sides: 1 }, unite: 'm', distancePosee: metres, chute: { genre: 'errance', marcheurId: c.id } }, cat);
    return;
  }
  const couple = corpsDuCouple(battle, c);
  const lanceur = inBattleId(battle, impose.lanceurId);
  if (impose.op.geste === 'fuir') {
    const loin = (pos: Pt) => (lanceur?.pos ? distanceDeCombat(scene, { ...c, pos }, lanceur, cat) : 0);
    const but = [...cases.keys()].map(tileFromKey).reduce((mieux: Pt, p) => (loin(p) > loin(mieux) ? p : mieux), c.pos);
    const fuite = but === c.pos ? null : cheminDuDeplacement(scene, battle, c, c.pos, but, cat);
    if (fuite) acheverLeMouvementImpose(get, set, c, fuite);
    return;
  }
  const cible = impose.op.geste === 'rejoindre' && impose.op.who === 'lanceur' ? lanceur && !isOutOfAction(lanceur, cat) ? lanceur : undefined
    : impose.op.geste === 'rejoindre' && impose.op.who === 'objet' ? tenantDeLObjetDuSort(battle, impose)
    : battle.combatants.filter((k) => k.pos && !couple.includes(k) && !isInanimate(k) && !isOutOfAction(k, cat))
      .sort((a, b) => distanceDeCombat(scene, c, a, cat) - distanceDeCombat(scene, c, b, cat))[0];
  const but = impose.op.geste === 'rejoindre' && impose.op.who === 'point' ? milieuDuSort(battle, impose, cat) : cible?.pos && { ...cible, pos: cible.pos };
  if (!but) return;
  const geom = mountOf(battle, c) ?? c;
  const chemin = cheminAuPlusPres(battle, scene, c, cases, placesAPortee(scene, geom, but, porteeDuContact(scene), cat), cat);
  if (chemin) acheverLeMouvementImpose(get, set, c, chemin);
}

/** Les cases que `c` gagne de son Mouvement, ou, `enCourse`, de sa Course (`reserveDeCourse`). */
const casesDuTour = (battle: BattleState, scene: Scene, c: Combatant, enCourse: boolean, cat: Catalogue): Map<string, number> =>
  casesDuMouvement(scene, enCourse ? { ...battle, runBudget: reserveDeCourse(battle, c, 0, echelleDe(scene), cat).total } : battle, c, cat);

/** Le chemin de `c` à la case de `cases` la plus proche, à la marche, de l'une des places `places` ; `null` s'il y est déjà. */
function cheminAuPlusPres(battle: BattleState, scene: Scene, c: Combatant, cases: ReadonlyMap<string, number>, places: Pt[], cat: Catalogue): Pt[] | null {
  const geom = mountOf(battle, c) ?? c, pos = garanti(c.pos, c.id, 'case du mobile');
  const { vers } = distancesDeMarcheVers(scene, places, moveEnv(scene, battle, geom, cat), cat);
  const reste = (k: string) => vers(k) ?? Infinity;
  const ici = tileKey(pos.x, pos.y, pos.z ?? 0);
  const arrivee = [...cases.keys()].reduce((mieux, k) => (reste(k) < reste(mieux) ? k : mieux), ici);
  return arrivee === ici ? null : cheminDuDeplacement(scene, battle, c, pos, tileFromKey(arrivee), cat);
}

/** Joue le tour de la personne du scénario `c` (`PersonneEnBataille`), qui ne fait que marcher : attachée, elle ne bouge pas ; menée, elle court au
 *  côté de son escorte ; seule, elle marche vers le lieu suivant de son itinéraire, celui où elle arrive passant au bout. MyEdO/game#5215 */
export function promenerLaPersonne(get: Get, set: SetFn, c: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  const personne = battle?.scenario?.personne;
  if (!battle || !scene || !personne || !c.pos || personne.lien?.tient) return;
  const guide = personne.escorte ? inBattleId(battle, personne.escorte) : undefined;
  const casesDuLieu = (id: string): Pt[] => sceneZoneTiles(garanti(scene.effectZones?.find((z) => z.id === id), id, 'lieu de l’itinéraire'));
  const [ici, ...suivants] = personne.itineraire;
  const yEst = !guide && !!ici && casesDuLieu(ici).some((p) => p.x === c.pos!.x && p.y === c.pos!.y && (p.z ?? 0) === (c.pos!.z ?? 0));
  const itineraire = yEst ? [...suivants, ici] : personne.itineraire;
  const but = guide?.pos ? autourDe(guide.pos) : itineraire.length ? casesDuLieu(itineraire[0]) : [];
  const cases = casesDuTour(battle, scene, c, !!guide, cat);
  const chemin = but.length ? cheminAuPlusPres(battle, scene, c, cases, but, cat) : null;
  set({ battle: { ...battle, ...mouvementDonne(scene, battle, c, cat), moveSnapshot: null, ...(yEst ? { scenario: { ...battle.scenario!, personne: { ...personne, itineraire } } } : {}) } });
  if (chemin) acheverLeMouvementImpose(get, set, c, chemin);
}

/** `c` erre de `metres` au plus dans la direction de la rangée `direction` de la Dispersion : il s'arrête à l'obstacle, à
 *  l'occupant, au bord d'une chute et où son Mouvement s'épuise (`arretSurLeChemin`). VDM 51 l.107 */
export function faireErrer(get: Get, set: SetFn, c: Combatant, direction: number, metres: number): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene || !c.pos || isOutOfAction(c, cat)) return;
  const geom = mountOf(battle, c) ?? c;
  const env = moveEnv(scene, battle, geom, cat);
  const { dx, dy } = rangeeDeDispersion(direction, cat);
  const cases = casesDansLaPortee(metres, echelleDe(scene));
  const portee = reachable(scene, c.pos, cases, env, cat);
  const { chemin, chute } = pushAway(scene, { gx: dx, gy: dy }, c.pos, cases, env, cat);
  const { x, y } = c.pos;
  const pas = (chute === undefined ? chemin : chemin.slice(0, -1)).filter((p) => p.x !== x || p.y !== y);
  const arret = arretSurLeChemin(scene, [{ ...c.pos }, ...pas], portee, cases, env, cat);
  if (arret && arret.chemin.length > 1) acheverLeMouvementImpose(get, set, c, arret.chemin);
}

/** Mène `c` au bout de `chemin` (`menerLeCouple`) et juge l'issue du combat que ses traversées ont pu clore. */
function acheverLeMouvementImpose(get: Get, set: SetFn, c: Combatant, chemin: Pt[]): void {
  menerLeCouple(get, set, c, chemin, chemin.slice(1));
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
}
