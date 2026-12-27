import { nomDe } from '../../engine/nom';
import type { Jeu, BattleState } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant, Weapon, WeaponLoadout, ShipPoste, ItemInstance } from '../../engine/types';
import { ev, evDuGeste, evLines, journaliser, prolonger } from '../combatLog';
import type { CombatEvent } from '../combatLog';
import { refusSetDejaChange } from '../refusDuTour';
import { auContact } from '../monde/footprint';
import { jouerLePort } from '../triggeredEffects';
import { portDe } from '../../engine/actesReconnus';
import type { LaissezPasser } from '../../engine/actesReconnus';
import { enfreint, franchirLaConscience } from '../infraction';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { campOf } from '../../engine/relations';
import { recomputeLoadout, armesDuSet, setCompatibleAvecSangle } from '../../engine/items/armesDuPorteur';
import { loadoutSetActive } from '../../engine/items/lots';
import { objetTenu } from '../../engine/items/gabarit';
import { isOutOfAction } from '../../engine/conditions';
import { serveAtPoste, tenirLaPiece } from '../monde/shipPostes';
import { isFrenzied } from '../../engine/psychology';
import { bus, EVT } from '../bus';
import { emitCombatEvent } from '../combatEvents';
import { refusDeLArmeSansCible } from './arme';

/** Les objets du set `loadoutId` de `c` hors de `tenus`, ce qu'il tient déjà. */
export function objetsPrisEnMain(c: Combatant, loadoutId: string | undefined, tenus: ReadonlySet<string | undefined>): ItemInstance[] {
  const lo = c.loadouts?.find((l) => l.id === loadoutId);
  return (c.items ?? []).filter((i) => (i.uid === lo?.main || i.uid === lo?.secondaire) && !tenus.has(i.uid));
}

/** Les objets de `c` que ses armes tiennent, hors de `tenus`, ce qu'il tenait déjà. */
export const armesNeuves = (c: Combatant, tenus: ReadonlySet<string | undefined>): ItemInstance[] =>
  (c.items ?? []).filter((i) => !tenus.has(i.uid) && c.weapons.some((w) => w.uid === i.uid));

/** `c` prend sa place à la pièce `poste` (`serveAtPoste`), Action gratuite, et le geste entre au journal. MDG 12 ; LDB 13 l.106 */
export function servirLaPiece(get: Get, set: SetFn, passe: LaissezPasser, c: Combatant, poste: ShipPoste): void {
  const { catalogue: cat } = get();
  serveAtPoste(passe, c, poste, garanti(get().battle, c.id, 'combat de la pièce servie').combatants, cat);
  const lignes = jouerLePort(get, set, passe, c, [poste.item]);
  const battle = garanti(get().battle, c.id, 'combat de la pièce servie');
  set({ battle: { ...battle, log: prolonger(get(), battle.log, [evDuGeste('detail', { id: c.id, nom: nomDe(c) }, { verbe: 'servirLaPiece', piece: objetTenu(poste.item) }, { kind: 'action', id: poste.station ? 'service-poste-a-bord' : 'service-poste' }), ...evLines(lignes, 'etat', c.id)]) } });
  bus.emit(EVT.SCENE_DIRTY);
}

/** `c`, admis (`passe`), prend en main la pièce `uid` dont il est premier servant (`tenirLaPiece`), et l'acte se joue (`jouerLePort`). LDB 13 l.106 ; DPG 29 l.40 ; LDB 40 l.25-31 */
export function changerDePiece(get: Get, set: SetFn, passe: LaissezPasser, c: Combatant, uid: string | undefined): void {
  const poste = tenirLaPiece(passe, c, uid, garanti(get().battle, c.id, 'combat de la pièce tenue').combatants, get().catalogue);
  if (poste) journaliser(get, set, jouerLePort(get, set, passe, c, [poste.item]), 'etat', { actorId: c.id });
}

/** `c` prend son set `loadoutId`, tenu de lui (`refusDePrendreLaPanoplie`) : ses armes re-dérivées et, en combat, le geste au
 *  journal, le plafond du Tour, puis `onDegaine` pour chaque arme qu'il ne tenait pas. LDB 13 l.106 ; ADE II 04 l.225 */
export function tenirLaPanoplie(get: Get, set: SetFn, passe: LaissezPasser, c: Combatant, loadoutId: string): void {
  const cat = get().catalogue;
  const tenues = new Set(c.weapons.map((w) => w.uid));
  loadoutSetActive(c, loadoutId);
  recomputeLoadout(c, cat);
  const lignes = jouerLePort(get, set, passe, c, objetsPrisEnMain(c, loadoutId, tenues));
  set(touchActors(get()));
  const battle = get().battle;
  if (!battle) {
    if (lignes.length) get().ecrireAuJournal(lignes);
    return;
  }
  const lo = garanti(c.loadouts?.find((l) => l.id === loadoutId), loadoutId, 'set d’armes pris en main');
  const auJournal = (evs: CombatEvent[]): void => set((s: Jeu) => ({ battle: { ...s.battle!, log: prolonger(s, s.battle!.log, evs) } }));
  set({ battle: { ...battle, loadoutSwapped: true } });
  auJournal([evDuGeste('detail', { id: c.id, nom: nomDe(c) }, { verbe: 'degainer', armes: armesDuSet(c, lo, cat).map(objetTenu) }, { kind: 'action', id: 'panoplie' }), ...evLines(lignes, 'etat', c.id)]);
  for (const weapon of c.weapons.filter((w) => w.uid && !tenues.has(w.uid))) {
    emitCombatEvent('onDegaine', { get, set, battle: get().battle, self: c, sink: (entree) => auJournal([ev('detail', entree, c.id)]), triggerCtx: { weapon } });
  }
}

/** Set actif choisi par l'IA d'un porteur qui a un set de tir et un set de mêlée : la mêlée au contact, en Frénésie ou
 *  quand la porte du joueur refuse l'arme de tir pour une raison que recharger ne lève pas (`refusDeLArmeSansCible`), le
 *  tir sinon, sous le plafond du Tour (`refusSetDejaChange`), hors le set que son dieu réprouve (`enfreint`). Le genre d'un set est celui de la première arme qu'il donne (`armesDuSet`). Sans dé. MyEdO/game#7417 */
export function aiSelectLoadout(get: Get, set: SetFn, enemy: Combatant, battle: BattleState): void {
  const { scene, catalogue: cat } = get();
  const sets = enemy.loadouts ?? [];
  if (sets.length < 2 || !enemy.pos) return;
  const setKind = (lo: WeaponLoadout): Weapon['type'] | null => setCompatibleAvecSangle(enemy, lo, cat) ? armesDuSet(enemy, lo, cat)[0]?.type ?? null : null;
  const rangedSet = sets.find((l) => setKind(l) === 'distance');
  const meleeSet = sets.find((l) => setKind(l) === 'melee');
  if (!rangedSet || !meleeSet) return; // pas un hybride tir+mêlée → on ne touche pas au set choisi
  const foes = battle.combatants.filter((c) => campOf(c) !== campOf(enemy) && !isOutOfAction(c, cat) && c.pos);
  const engaged = foes.some((f) => auContact(scene, enemy, f, cat));
  const refus = refusDeLArmeSansCible(get, enemy, armesDuSet(enemy, rangedSet, cat)[0]);
  const want = engaged || isFrenzied(enemy) || (refus && refus.motif !== 'armeARecharger') ? meleeSet : rangedSet;
  if (enemy.activeLoadoutId === want.id || refusSetDejaChange(battle)) return;
  // LDB 40 l.25-31
  const port = [portDe(objetsPrisEnMain(enemy, want.id, new Set(enemy.weapons.map((w) => w.uid))))];
  const passe = enfreint(enemy, port, get().gameTime, cat) ? null : franchirLaConscience(get, set, enemy, port);
  if (passe) tenirLaPanoplie(get, set, passe, enemy, want.id);
}
