/**
 * LE RETRAIT DU JEU (op `retirerDuJeu`) : un combattant quitte la rencontre, ou un héros les siens, pour un temps, et y revient
 * quand l'effet qui l'en tient s'achève, par son terme, sa dissipation, l'incantation suivante du même Sort ou la mort de son lanceur.
 * VDM 39 l.162-164 ; VDM 45 l.25 ; VDM 57 l.148-154
 */
import { absentDuMonde, removeActiveEffects, rentrerDansLaRencontre, sortirDeLaRencontre } from '../engine/conditions';
import { isFromSpell, lancerDe } from '../engine/dispel';
import { clearEngagementOf } from '../engine/engagement';
import { entreeDeFait, entreeEnPresence, type Applique } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import type { OpsCtx } from '../engine/ops/contexte';
import { campOf } from '../engine/relations';
import { TIME_COST } from '../engine/timeCost';
import type { ActiveEffect, Combatant } from '../engine/types';
import { bus, EVT } from './bus';
import { compagnieDeLaPlace, estDetention, herosPlaces, placeDuHeros } from './compagnies';
import { journaliser } from './combatLog';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import type { BattleState } from './etatDeBataille';
import { jouerFlowEntier } from './effets/marche';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { rendreAuxSiens, sansSaPlace } from './justiceFlow';
import { avecLaBataille, inBattleId, porteurParId } from './monde/combatants';
import { poserPresDe } from './poursuiteDuCombat';

/** Le crochet d'`applyOps` qui JOUE l'op `retirerDuJeu` (`OpsCtx.onRetraitDuJeu`) : la cible sort de la rencontre, ou le héros quitte
 *  les siens. */
export function crochetDuRetraitDuJeu(get: Get, set: Set): Required<Pick<OpsCtx, 'onRetraitDuJeu'>> {
  return {
    onRetraitDuJeu: (cible) => {
      const { battle, catalogue } = get();
      const a: Applique = [];
      if (!battle || battle.over) return partirHorsDuMonde(get, set, cible) ? [entreeDeFait(cible, { genre: 'presence', cible: cible.id, camp: campOf(cible), raison: 'horsDuMonde', valeur: -1 })] : a;
      if (!inBattleId(battle, cible.id)) return a;
      clearEngagementOf(battle.combatants, cible.id);
      sortirDeLaRencontre(cible, 'horsDuMonde', null, a, catalogue);
      bus.emit(EVT.SCENE_DIRTY);
      return a;
    },
  };
}

/** L'effet tient-il son porteur hors du jeu ? */
const retire = (e: ActiveEffect): boolean => !!e.retireDuJeu;

/** Son absence tient-elle jusqu'à l'incantation suivante du même Sort ? VDM 45 l.25 */
const jusquALIncantation = (e: ActiveEffect): boolean => !!e.retireDuJeu?.prochaineIncantation;

/** Les héros hors du jeu de l'état `s`. */
const absents = (s: Pick<Jeu, 'detenus'>): Jeu['detenus'] => s.detenus.filter((d) => !estDetention(d));

/** Hors de la rencontre, l'absence qui courait jusqu'à la fin d'un tour dure un Round. VDM 57 l.148-154 */
function enRounds(c: Combatant): void {
  c.activeEffects = c.activeEffects?.map((e) => (retire(e) && e.duration.scale === 'tours' ? { ...e, duration: { scale: 'rounds', left: 1 } } : e));
}

/** Le héros `heros` quitte sa place pour le temps de l'effet qui le retire du jeu ; `false` quand il n'est ni au groupe ni en réserve.
 *  VDM 39 l.164 ; VDM 57 l.153 */
function partirHorsDuMonde(get: Get, set: Set, heros: Combatant): boolean {
  const s = get();
  const place = placeDuHeros(s, heros.id);
  if (!place || place.ou === 'geole' || place.ou === 'horsDuMonde') return false;
  enRounds(heros);
  const termes = (heros.activeEffects ?? []).filter(retire).flatMap(({ duration: d }) => (d.scale === 'clock' ? [d.until] : d.scale === 'rounds' ? [s.gameTime + d.left * TIME_COST.combatRound] : []));
  const sans = sansSaPlace(s, heros.id);
  set({ ...sans, detenus: [...sans.detenus, { heros, compagnie: compagnieDeLaPlace(s, place), depuis: s.gameTime, ...(termes.length ? { terme: Math.max(...termes) } : {}), horsDuMonde: true }] });
  return true;
}

/** Les héros de `battle` que sa fin trouve hors du jeu le restent, retenus loin des leurs jusqu'à leur retour. VDM 57 l.153 */
export function garderLesAbsents(get: Get, set: Set, battle: BattleState): void {
  for (const c of battle.combatants.filter(absentDuMonde)) {
    const heros = placeDuHeros(get(), c.id)?.heros;
    if (heros?.activeEffects?.some(retire)) partirHorsDuMonde(get, set, heros);
  }
}

/** Rend `c` à la rencontre, à sa case ou à la plus proche libre, ou aux siens, quand un effet de `echus` l'en tenait et qu'aucun autre
 *  ne l'en tient plus. VDM 45 l.25 ; VDM 57 l.153 */
export function revenirEnJeu(get: Get, set: Set, c: Combatant, echus: readonly ActiveEffect[]): EntreeDuJournal[] {
  if (!echus.some(retire) || c.activeEffects?.some(retire)) return [];
  const { battle, scene, catalogue } = get();
  if (battle && !battle.over && inBattleId(battle, c.id)) {
    if (!absentDuMonde(c)) return [];
    rentrerDansLaRencontre(c);
    if (scene && c.pos) poserPresDe(scene, battle, c, c.pos, catalogue);
    bus.emit(EVT.SCENE_DIRTY);
  } else {
    const absent = absents(get()).find((d) => d.heros.id === c.id);
    if (!absent) return [];
    rendreAuxSiens(get, set, absent);
  }
  return [entreeEnPresence(c, 'retour')];
}

/** Achève les retraits que retient `pred`, et joue leur fin (`jouerLesFinsDEffet`), `fin` au lieu de
 *  la leur quand elle est donnée. */
function rappeler(get: Get, set: Set, pred: (e: ActiveEffect) => boolean, fin?: (e: ActiveEffect) => ActiveEffect['flowAtExpiry']): void {
  for (const c of avecLaBataille(get(), herosPlaces(get()))) {
    const entrees: Applique = [];
    const echus = removeActiveEffects(c, (e) => retire(e) && pred(e), entrees, get().catalogue);
    if (!echus.length) continue;
    journaliser(get, set, [...entrees, ...jouerLesFinsDEffet(get, set, c, fin ? echus.map((e) => ({ ...e, flowAtExpiry: fin(e) })) : echus)], 'sort', { actorId: c.id });
  }
}

/** `casterId` lance de nouveau `spellId` : ceux que ce Sort a retirés reviennent. VDM 45 l.25 */
export const rappelerParLIncantation = (get: Get, set: Set, spellId: string, casterId: string): void =>
  rappeler(get, set, (e) => jusquALIncantation(e) && isFromSpell(e, spellId, casterId));

/** Ceux que tenait un lanceur mort avant sa prochaine incantation reviennent, et subissent ce que le Sort en dit. VDM 45 l.25 */
export const rappelerLesOrphelins = (get: Get, set: Set): void =>
  rappeler(get, set, (e) => jusquALIncantation(e) && !!porteurParId(get(), lancerDe(e)?.casterId ?? '')?.dead, (e) => e.retireDuJeu?.siLanceurMort);

/** Au terme de la rencontre, ceux que tenait un lanceur qui n'est à aucune place des héros reviennent : il ne relancera plus le Sort. */
export const rappelerSansLanceur = (get: Get, set: Set): void =>
  rappeler(get, set, (e) => jusquALIncantation(e) && !placeDuHeros(get(), lancerDe(e)?.casterId ?? ''));

/** Au terme de la rencontre, qui devait revenir à la fin de son tour revient et subit son retour. VDM 57 l.148-154 */
export const rappelerLesFinsDeTour = (get: Get, set: Set): void =>
  rappeler(get, set, (e) => e.duration.scale === 'tours');

/** Personne du groupe n'étant plus debout, un de ses héros reviendra-t-il au jeu à son terme ? Hors du tour de campagne et de toute
 *  séquence, le temps avance alors jusqu'au premier retour. VDM 39 l.164 ; VDM 57 l.153 */
export function attendreUnAbsent(get: Get): boolean {
  const s = get();
  const termes = absents(s).flatMap((d) => (d.compagnie === s.compagnieDuGroupe && d.terme !== undefined ? [d.terme] : []));
  if (!termes.length) return false;
  const attente = Math.min(...termes) - s.gameTime;
  if (attente > 0 && !s.pendingCascade && !s.tourDeCampagne) jouerFlowEntier(s.avancerLeTemps(attente));
  return true;
}
