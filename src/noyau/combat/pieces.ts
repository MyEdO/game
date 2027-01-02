import { nomDe } from '../../engine/nom';
import type { Jeu } from '../etat';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant, Weapon, WeaponLoadout, ShipPoste, ItemInstance } from '../../engine/types';
import { ev, evDuGeste, evLines, journaliser, prolonger } from '../combatLog';
import type { CombatEvent } from '../combatLog';
import { refusSetDejaChange } from '../refusDuTour';
import { auContact, distanceDeContact } from '../monde/footprint';
import { distanceDeCombat } from '../monde/lineOfSight';
import { voileDuLieu } from '../meteoDuLieu';
import { bestAttackEV } from '../monde/aiSpellValue';
import { maxBy } from '../../engine/pick';
import { jouerLePort } from '../declenchement';
import { portDe } from '../../engine/actesReconnus';
import type { LaissezPasser } from '../../engine/actesReconnus';
import { enfreint } from '../infraction';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { campOf } from '../../engine/relations';
import { recomputeLoadout, armesDuSet, estUneVraieArme, setCompatibleAvecSangle } from '../../engine/items/armesDuPorteur';
import { loadoutSetActive, loadoutVide } from '../../engine/items/lots';
import { isUnarmed } from '../../engine/items/arme';
import { objetTenu } from '../../engine/items/gabarit';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { serveAtPoste, tenirLaPiece } from '../monde/shipPostes';
import { isFrenzied } from '../../engine/psychology';
import { bus, EVT } from '../bus';
import { emitCombatEvent } from '../combatEvents';
import { refusDeLArmeSansCible } from './arme';
import { contexteDesCoups } from './vueIA';
import { tirRetenu } from '../monde/ai/frappe';
import { surFichesFigees } from '../../engine/fichesFigees';

/** Les objets du set `loadoutId` de `c` hors de `tenus`, ce qu'il tient déjà. */
export function objetsPrisEnMain(c: Combatant, loadoutId: string | undefined, tenus: ReadonlySet<string | undefined>): ItemInstance[] {
  const lo = c.loadouts?.find((l) => l.id === loadoutId);
  return (c.items ?? []).filter((i) => (i.uid === lo?.main || i.uid === lo?.secondaire) && !tenus.has(i.uid));
}

/** Les objets de `c` que ses armes tiennent, hors de `tenus`, ce qu'il tenait déjà. */
export const armesNeuves = (c: Combatant, tenus: ReadonlySet<string | undefined>): ItemInstance[] =>
  (c.items ?? []).filter((i) => !tenus.has(i.uid) && c.weapons.some((w) => w.uid === i.uid));

/** `c` prend sa place à la pièce `poste` (`serveAtPoste`), Action gratuite, et le geste entre au journal. MDG 54-58 ; LDB 13 l.106 */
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
  const tenue = tenirLaPiece(passe, c, uid, garanti(get().battle, c.id, 'combat de la pièce tenue').combatants, get().catalogue);
  if (tenue) journaliser(get, set, [...tenue.perdu, ...jouerLePort(get, set, passe, c, [tenue.poste.item])], 'etat', { actorId: c.id });
}

/** `c` prend son set `loadoutId`, tenu de lui (`refusDePrendreLaPanoplie`) : ses armes re-dérivées et, en combat, le geste au
 *  journal, le plafond du Tour, puis `onDegaine` pour chaque arme qu'il ne tenait pas. LDB 13 l.106 ; ADE II 21 l.223 */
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
  /** Un set vide laisse en main l'arme de sa fiche. */
  const duSet = armesDuSet(c, lo, cat);
  auJournal([evDuGeste('detail', { id: c.id, nom: nomDe(c) }, { verbe: 'degainer', armes: (duSet.length ? duSet : c.weapons.filter(estUneVraieArme)).map(objetTenu) }, { kind: 'action', id: 'panoplie' }), ...evLines(lignes, 'etat', c.id)]);
  for (const weapon of c.weapons.filter((w) => w.uid && !tenues.has(w.uid))) {
    emitCombatEvent('onDegaine', { get, set, battle: get().battle, self: c, sink: (entree) => auJournal([ev('detail', entree, c.id)]), triggerCtx: { weapon } });
  }
}

/** Le set d'armes que l'IA veut en main (`prendreLaPanoplie`), s'il n'y est pas, sous le plafond du Tour (`refusSetDejaChange`), hors ceux que son dieu réprouve (`enfreint`) : le
 *  meilleur de son genre, à valeur égale une arme avant les mains nues, puis celui en main ; le genre est celui de la première arme que le set donne, les mains nues
 *  comprises, et sa valeur, le coup espéré sur l'adversaire le plus proche moins celui qu'il laisse recevoir. Entre un set de tir et
 *  un set de mêlée, la mêlée au contact, en Frénésie ou quand la porte du joueur refuse l'arme de tir pour une raison que recharger
 *  ne lève pas (`refusDeLArmeSansCible`), ou quand il retient son tir sur tous ceux qu'il a en vue (`tirRetenu`), le tir sinon.
 *  Sans set de mêlée, en Frénésie ou devant ce refus, le set sans arme (`setAMainsNues`). Sans dé. MyEdO/game#7417 ; #5042 ; LDB 40 l.25-31 ; LDB 14 l.153 */
export function panoplieDeLIA(get: Get, enemy: Combatant, battle: BattleState): string | undefined {
  const { scene, catalogue: cat, gameTime } = get();
  const sets = enemy.loadouts ?? [];
  if (!sets.length || (sets.length < 2 && enemy.weapons[0]?.type !== 'distance') || !enemy.pos || refusSetDejaChange(battle)) return undefined;
  const foes = battle.combatants.filter((c) => campOf(c) !== campOf(enemy) && !isOutOfAction(c, cat) && c.pos);
  const proche = maxBy(foes, (f) => -distanceDeContact(scene, enemy, f, cat))?.item;
  if (!proche) return undefined;
  const enMain = (lo: WeaponLoadout, clone = structuredClone(enemy)): Combatant => {
    loadoutSetActive(clone, lo.id);
    recomputeLoadout(clone, cat);
    return clone;
  };
  const estDesarme = (porteur: Combatant): boolean => porteur.weapons.every(isUnarmed);
  const tenus = new Set(enemy.weapons.map((w) => w.uid));
  const port = (id: string) => [portDe(objetsPrisEnMain(enemy, id, tenus))];
  const prises = sets.filter((lo) => setCompatibleAvecSangle(enemy, lo, cat) && !enfreint(enemy, port(lo.id), gameTime, cat))
    .map((lo) => ({ id: lo.id, porteur: enMain(lo) }))
    .sort((a, b) => Number(estDesarme(a.porteur)) - Number(estDesarme(b.porteur)) || Number(b.id === enemy.activeLoadoutId) - Number(a.id === enemy.activeLoadoutId));
  return surFichesFigees([...battle.combatants, ...prises.map(({ porteur }) => porteur)], () => {
    const meilleure = (genre: Weapon['type']) => maxBy(prises.filter(({ porteur }) => porteur.weapons[0]?.type === genre), ({ porteur }) =>
      bestAttackEV(porteur, proche, cat) - bestAttackEV(proche, porteur, cat))?.item;
    const [tir, melee] = [meilleure('distance'), meilleure('melee')];
    const refus = tir && refusDeLArmeSansCible(get, enemy, tir.porteur.weapons[0]);
    const retientSesTirs = (tireur: Combatant): boolean => {
      const ctx = contexteDesCoups(get), [arme] = tireur.weapons;
      const enVue = foes.filter((f) => !ctx.environ(tireur, f, arme).blocked);
      return enVue.length > 0 && enVue.every((f) => tirRetenu(ctx, tireur, f, arme, distanceDeCombat(scene, tireur, f, cat, voileDuLieu(get(), tireur)), cat));
    };
    const setAMainsNues = (): WeaponLoadout | undefined => {
      const clone = structuredClone(enemy), vide = loadoutVide(clone);
      return setCompatibleAvecSangle(enemy, vide, cat) && enMain(vide, clone).weapons.slice(0, 1).some(isUnarmed) ? loadoutVide(enemy) : undefined;
    };
    const sansTir = isFrenzied(enemy) || (!!refus && refus.motif !== 'armeARecharger');
    const auCorpsACorps = sansTir || foes.some((f) => auContact(scene, enemy, f, cat)) || (!!tir && !!melee && retientSesTirs(tir.porteur));
    const voulue = auCorpsACorps ? melee ?? (sansTir ? setAMainsNues() : undefined) ?? tir : tir ?? melee;
    return voulue?.id === enemy.activeLoadoutId ? undefined : voulue?.id;
  });
}
