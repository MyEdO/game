/**
 * Le Vol de ses propres ailes : qui finit son Mouvement en l'air y reste jusqu'à son tour, où il descend agir et ne se déplace
 * qu'au Vol ; qui n'en est plus capable tombe. LDB 85 l.433-439 ; CRB 115 l.108-110
 */
import { regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { METRES_PAR_PIED } from '../../engine/coque';
import { mouvementDeVol } from '../../engine/encumbrance';
import { entreeDeGeste} from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import { campOf } from '../../engine/relations';
import type { Combatant } from '../../engine/types';
import { echelleDe } from '../../geometry/grid';
import { journaliser } from '../combatLog';
import { caseLibreAutourDe } from '../combatPlacement';
import { ouvrirChute } from '../effets/ops';
import type { Get, Set as SetFn } from '../flowTypes';
import { corpsDuCouple } from '../monde/combatants';
import { arriveeOccupee } from '../monde/combatGeometry';
import { footprintN, footprintTiles } from '../monde/footprint';
import type { Scene } from '../monde/scene';
import { placerLeCouple } from '../monde/spawn';
import { casesParcourues, enLAir, mountOf, prendreToutLeMouvement } from '../mount';
import { refusEngage } from '../refusDuTour';
import { jouerSousLePiloteIA } from './tourPilote';
import { isOutOfAction } from '../../engine/poseDesEtats';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { BattleState } from '../etatDeBataille';

/** Le corps qui porte `c` a-t-il de quoi voler ? */
const peutVoler = (battle: BattleState, c: Combatant, cat: Catalogue): boolean => {
  const corps = mountOf(battle, c) ?? c;
  return !isOutOfAction(corps, cat) && mouvementDeVol(corps, cat) !== null;
};

/** Le couple de `c` s'élève à la hauteur de vol (règle `hauteur-de-vol`), ou regagne le sol, sur la case libre la plus proche quand un
 *  autre tient la sienne : SEULE écriture de l'altitude de qui vole de ses ailes. LDB 85 l.433 ; CRB 115 l.108 */
function poserLeVol(scene: Scene | null, battle: BattleState, c: Combatant, enVol: boolean, cat: Catalogue): void {
  for (const corps of corpsDuCouple(battle, c)) {
    if (enVol) corps.altitude = Math.round(regle('hauteur-de-vol', cat) / METRES_PAR_PIED);
    else delete corps.altitude;
  }
  const corps = mountOf(battle, c) ?? c, { pos } = corps;
  if (!scene || !pos) return;
  const prise = !enVol && footprintTiles(pos, footprintN(corps, cat)).some((p) => arriveeOccupee(scene, battle, corps, { ...p, z: pos.z }, cat));
  placerLeCouple(battle, scene, corps, (prise && caseLibreAutourDe(scene, battle, corps, pos, cat)) || pos, cat);
}

/** L'actif `c` ouvre son tour en vol : il descend agir, et rend son id (`BattleState.partiEnVol`). LDB 85 l.435 ; CRB 115 l.108 */
export function ouvrirEnVol(get: Get, c: Combatant): string | undefined {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !enLAir(battle, c) || !peutVoler(battle, c, cat)) return undefined;
  poserLeVol(scene, battle, c, false, cat);
  return c.id;
}

/** `c`, encore en l'air à son tour, n'est plus capable de voler : son couple tombe de la hauteur de vol ; une dépouille regagne le
 *  sol. LDB 85 l.435 ; CRB 115 l.108 */
export function tomberDuCiel(get: Get, set: SetFn, c: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !enLAir(battle, c)) return;
  poserLeVol(scene, battle, c, false, cat);
  if (c.dead) return;
  const metres = regle('hauteur-de-vol', cat);
  journaliser(get, set, [entreeDeGeste({ id: c.id, nom: nomDe(c) }, { verbe: 'tomberDuCiel', metres })], 'deplacement', { actorId: c.id, entite: { kind: 'trait', id: 'vol' } });
  for (const corps of corpsDuCouple(battle, c)) ouvrirChute(get, set, corps, metres);
}

/** Ce qui retient l'actif `c` de finir son Mouvement en l'air (`enVol`) ou posé : il n'a pas volé ce Tour, il l'est déjà, ou un
 *  adversaire Engagé le tient au sol. LDB 85 l.433-435 ; CRB 115 l.108 */
export function refusDeChangerDeVol(battle: BattleState, c: Combatant, enVol: boolean, cat: Catalogue): RaisonDuRefus | null {
  if (enLAir(battle, c) === enVol) return { motif: enVol ? 'enVol' : 'pasEnVol', qui: nomDe(c) };
  if (!enVol) return null;
  if (!peutVoler(battle, c, cat) || (battle.partiEnVol !== c.id && !casesParcourues(battle))) return { motif: 'pasEnVol', qui: nomDe(c) };
  return refusEngage(battle.combatants, c, cat);
}

/** L'état du tour une fois que `c` finit son Mouvement en l'air (`enVol`) ou se pose : il n'en a plus. LDB 85 l.433-435 ; CRB 115 l.108 */
export function changerDeVol(scene: Scene | null, battle: BattleState, c: Combatant, enVol: boolean, cat: Catalogue): Partial<BattleState> {
  const clos = prendreToutLeMouvement(battle, c, echelleDe(scene), cat);
  poserLeVol(scene, battle, c, enVol, cat);
  return {
    ...clos, action: null, reachable: new Map(), preview: null, moveSnapshot: null, runBudget: null,
    ...(battle.reserveDeMouvement ? { reserveDeMouvement: { ...battle.reserveDeMouvement, reste: 0 } } : {}),
    ...(battle.moveDeFuite ? { moveDeFuite: { ...battle.moveDeFuite, reste: 0 } } : {}),
  };
}

/** Politique maison de l'IA : à la fin de son tour, un volant sans arme à distance continue de voler tant qu'un adversaire
 *  en tient une ; sinon il se pose. LDB 85 l.433-439 ; CRB 115 l.108-110 */
export function deciderDuVol(get: Get, c: Combatant): void {
  const { battle, catalogue: cat } = get();
  if (!battle || refusDeChangerDeVol(battle, c, true, cat)) return;
  const tire = (x: Combatant) => x.weapons.some((w) => w.type === 'distance');
  if (!tire(c) && battle.combatants.some((x) => campOf(x) !== campOf(c) && !isOutOfAction(x, cat) && tire(x))) jouerSousLePiloteIA(get, c, (a) => a.basculerLeVol());
}
