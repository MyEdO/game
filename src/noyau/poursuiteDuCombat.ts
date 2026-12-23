/**
 * LA POURSUITE D'UN CAMP QUI FUIT LE COMBAT : ses fuyards, que les adversaires encore debout pourchassent
 * (`pursuitFlow.ts`), sèment leurs poursuivants ou rentrent dans la même rencontre, que `checkBattleOver` juge.
 * LDB 15 l.88-108 ; AA 10 l.422-434 ; MyEdO/game#511
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { COND, hasCondition, rentrerDansLaRencontre, sortirDeLaRencontre } from '../engine/conditions';
import { entreeEnPresence, type Applique } from '../engine/faits';
import { DISTANCES_DE_DEPART, type VerdictDePoursuite } from '../engine/pursuit';
import { campOf } from '../engine/relations';
import type { Combatant } from '../engine/types';
import { sceneMetresPerTile } from '../geometry/grid';
import { advanceTurn, checkBattleOver, tientSonCamp } from './combatFlow';
import { bus, EVT } from './bus';
import { evLines, prolonger } from './combatLog';
import { plateauAQuitter } from './combat/sortieDuCombat';
import type { BattleState } from './etat';
import type { Get, Set } from './flowTypes';
import { inBattleId } from './monde/combatants';
import { occupied } from './monde/combatGeometry';
import { distanceDeCombat, footprintN, footprintTiles } from './monde/footprint';
import type { Scene } from './monde/scene';
import { isMount, mountOf, mouvementDeMarche } from './mount';
import { ouvrirLaPoursuite } from './pursuitFlow';
import { freeTilesNear } from './summonFlow';
import type { FragmentDeTables } from './tablesPosees';

/** L'écart du plateau entre les fuyards `proies` et leurs poursuivants, en Marches du poursuivant le mieux placé, dans
 *  les Distances de départ : valeur maison, #511. LDB 15 l.18-31, l.90 */
function ecartDuPlateau(scene: Scene, battle: BattleState, proies: Combatant[], poursuivants: Combatant[], cat: Catalogue): number {
  const metres = sceneMetresPerTile(scene);
  const marches = poursuivants.flatMap((p) => proies.map((h) => (distanceDeCombat(scene, p, h, cat) * metres) / (2 * mouvementDeMarche(battle, p))));
  return Math.max(DISTANCES_DE_DEPART.min, Math.min(DISTANCES_DE_DEPART.max, Math.ceil(Math.min(...marches))));
}

/** Ouvre la poursuite des `fuyards` d'un camp qui a quitté le combat par les adversaires qui tiennent le leur, ont un
 *  Mouvement et ne sont pas Brisés ; `false` quand il n'en reste aucun, que chaque fuyard a semé les siens
 *  (`BattleState.semes`), ou que le plateau n'a pas d'issue ou est une Scène de bataille de masse. AA 10 l.422-434 */
export function poursuivreLesFuyards(get: Get, set: Set, fuyards: readonly Combatant[]): boolean {
  const s = get();
  const { battle, scene, catalogue: cat } = s;
  if (!battle || s.massBattle || !plateauAQuitter(scene)) return false;
  const proies = fuyards.filter((c) => !c.dead && !isMount(c) && !battle.semes?.includes(c.id));
  const poursuivants = battle.combatants.filter((c) => proies.length > 0 && tientSonCamp(s, c, campOf(proies[0]) === 'groupe' ? 'hostile' : 'groupe', cat)
    && !isMount(c) && mouvementDeMarche(battle, c) > 0 && !hasCondition(c, COND.brise, cat));
  if (!poursuivants.length) return false;
  ouvrirLaPoursuite(get, set, {
    fuyards: proies.map(({ id }) => ({ id })), poursuivants: poursuivants.map(({ id }) => ({ id })),
    distance: (proies.some((c) => c.id === battle.order[battle.turn]) ? battle.avance : undefined) ?? ecartDuPlateau(scene, battle, proies, poursuivants, cat),
    suite: { verbe: 'reprendreLeCombat' },
  });
  return true;
}

/** Pose `c`, et sa monture sous lui, à la case libre la plus proche de `centre`, `centre` même quand elle est libre. */
function poserPresDe(scene: Scene, battle: BattleState, c: Combatant, centre: NonNullable<Combatant['pos']>, cat: Catalogue): void {
  const corps = mountOf(battle, c) ?? c;
  const prises = occupied(battle, corps, cat);
  const libre = footprintTiles(centre, footprintN(corps, cat)).every((t) => !prises.has(`${t.x},${t.y},${centre.z ?? 0}`));
  const pos = libre ? centre : freeTilesNear(scene, battle, centre, 1, corps, cat)[0];
  if (pos) for (const x of [c, corps]) x.pos = { ...pos };
}

/** Joue le verdict de la poursuite sur le combat : les poursuivis rejoints, et chaque sacrifié face à qui s'est arrêté
 *  pour lui, y rentrent près de leur sortie, leurs poursuivants auprès d'eux, leur bande dissoute ; les autres ont semé
 *  les leurs, et ceux qui couraient encore après eux quittent la rencontre quand elle reprend. LDB 15 l.94 */
function reprendreLeCombat(get: Get, set: Set, { rejoints, fuyards, poursuivants, abandonnes }: VerdictDePoursuite): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return;
  const enJeu = (ids: readonly string[]) => ids.flatMap((id) => inBattleId(battle, id) ?? []);
  const arretes = abandonnes.filter((x) => x.face !== undefined);
  const revenants = enJeu([...(rejoints ? fuyards : []), ...arretes.map((x) => x.id)]);
  const a: Applique = [];
  for (const c of revenants) {
    for (const x of [c, mountOf(battle, c)]) if (x) rentrerDansLaRencontre(x);
    a.push(entreeEnPresence(c, 'rejoint'));
    if (c.pos) poserPresDe(scene, battle, c, c.pos, cat);
  }
  if (!rejoints && revenants.length) for (const c of enJeu(poursuivants)) for (const x of [c, mountOf(battle, c)]) if (x) sortirDeLaRencontre(x, 'poursuite', null, a, cat);
  const proies = rejoints ? enJeu(fuyards) : [];
  for (const [i, id] of (rejoints ? poursuivants : []).entries()) auContact(id, proies[i % proies.length]);
  for (const x of arretes) auContact(x.face!, inBattleId(battle, x.id));
  function auContact(id: string, proie: Combatant | undefined): void {
    const chasseur = inBattleId(battle, id);
    if (chasseur && proie?.pos && distanceDeCombat(scene, chasseur, proie, cat) > 1) poserPresDe(scene!, battle!, chasseur, proie.pos, cat);
  }
  const semes = [...(rejoints ? [] : fuyards), ...abandonnes.filter((x) => x.face === undefined).map((x) => x.id)];
  const bandes = { ...battle.bandes };
  for (const c of revenants) delete bandes[campOf(c)];
  set({ battle: { ...battle, bandes, avance: undefined, semes: [...(battle.semes ?? []), ...semes], log: prolonger(get(), battle.log, evLines(a, 'fuite')) } });
  bus.emit(EVT.SCENE_DIRTY);
  if (!checkBattleOver(get, set)) advanceTurn(get, set);
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: { reprendreLeCombat: (get, set, { verdict }) => reprendreLeCombat(get, set, verdict) },
} satisfies FragmentDeTables;
