/**
 * LA DÉROUTE D'UNE BANDE (MyEdO/game#5539) : chaque camp de la rencontre est une bande, figée à l'ouverture du combat.
 * Ses pertes (tués ou réduits à 0 Blessure), que `checkBattleOver` balaie, et les sorts qui la visent font tester le
 * Commandement de son chef ; l'échec, ou ses tués et hors de combat au-delà du seuil de fuite, la font fuir : chaque membre
 * debout sort de la rencontre (`exitReason: 'fuite'`), et `checkBattleOver` en tire l'issue. Règles optionnelles `deroute-seuil-premier-test`, `deroute-difficulte`,
 * `deroute-seuil-fuite`. MSRC 14 l.163-165 ; AU1 10 l.387 ; LDB 13 l.19 ; LDB 75 l.7
 */
import { isOutOfAction, sortirDeLaRencontre } from '../engine/conditions';
import { isVehicle } from '../engine/coque';
import { entreeDeFait, faitDeFuite } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { rule } from '../engine/policy';
import { isPsychImmune } from '../engine/psychology';
import { campOf, type Camp } from '../engine/relations';
import { partyBest } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { combatStakeRef } from '../data';
import { t } from '../i18n';
import type { CombatHook } from './combatHooks';
import type { Get, Set } from './flowTypes';
import type { BattleState, Jeu } from './etat';
import { inBattleId, meneurDuMonde } from './monde/combatants';
import { pushMono, type RollRequest } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

const DEROUTE = 'deroute';

/** MSRC 14 l.163 */
const COMMANDEMENT = { skill: { id: 'commandement' } } as const satisfies RollRequest['test'];

/** Un membre d'une bande : ni engin servi, ni monture, ni coque. */
const estMembre = (c: Combatant): boolean => !c.inert && !c.mountable && !isVehicle(c);

/** Une perte qui compte au Test : tué, hors de combat ou réduit à 0 Blessure. MSRC 14 l.163 */
const estUnePerte = (c: Combatant): boolean => isOutOfAction(c) || (!!c.wounds && c.wounds.current <= 0);

const membresDe = (battle: BattleState, camp: Camp): Combatant[] =>
  (battle.bandes?.[camp]?.effectif ?? []).flatMap((id) => inBattleId(battle, id) ?? []);

/** Une étape de déroute de la bande `camp` attend-elle sa validation (au curseur de sa séquence ou derrière) ? */
const etapeEnAttente = (s: Jeu, camp: Camp): boolean =>
  [s.pendingCascade, ...s.suspendedCascades].some((c) => c?.participants.slice(c.cursor).some((e) => e.kind === DEROUTE && e.meta?.bande === camp));

/** Le chef de la bande parmi ses membres debout : le meneur pour le groupe, sinon le premier au meilleur Commandement. */
function chefDe(s: Jeu, camp: Camp, aptes: Combatant[]): Combatant | undefined {
  const meneur = camp === 'groupe' ? meneurDuMonde(s) : undefined;
  return aptes.find((c) => c.id === meneur?.id) ?? partyBest(aptes, COMMANDEMENT)?.actor;
}

/** Chaque membre encore debout la quitte en fuyant, sauf l'immunisé à la Psychologie ; rend les faits du journal.
 *  LDB 13 l.19 ; LDB 85 l.179 */
function fuir(membres: Combatant[]): EntreeDuJournal[] {
  return membres.filter((c) => !isOutOfAction(c) && !isPsychImmune(c)).map((c) => {
    sortirDeLaRencontre(c, 'fuite', null);
    return entreeDeFait(c, faitDeFuite(c));
  });
}

/** Pèse la bande `camp` : au-delà du seuil de fuite en tués ou hors de combat elle fuit, à partir du seuil du premier
 *  Test en tués ou réduits à 0 Blessure son chef teste son Commandement, une seule étape à la fois ; une bande dont
 *  chaque membre debout est immunisé à la Psychologie ne fait ni l'un ni l'autre. Rend les faits de la fuite.
 *  MSRC 14 l.163-165 ; AU1 10 l.387 ; LDB 85 l.179 */
function peserLaBande(get: Get, set: Set, battle: BattleState, camp: Camp): EntreeDuJournal[] {
  const membres = membresDe(battle, camp);
  const debout = membres.filter((c) => !isOutOfAction(c));
  if (membres.some((c) => c.exitReason === 'fuite') || debout.every((c) => isPsychImmune(c))) return [];
  const effectif = battle.bandes?.[camp]?.effectif.length ?? 0;
  if ((membres.length - debout.length) * 100 > effectif * rule('deroute-seuil-fuite')) return fuir(membres);
  const pertes = membres.filter(estUnePerte).length;
  if (pertes * 100 < effectif * rule('deroute-seuil-premier-test') || etapeEnAttente(get(), camp)) return [];
  const chef = chefDe(get(), camp, debout);
  if (!chef) return [];
  pushMono(set, (index) => ({
    id: `${DEROUTE}-${index}`, kind: DEROUTE, actor: chef, ligne: { test: COMMANDEMENT }, difficulty: rule('deroute-difficulte'),
    label: t('deroute.test'), meta: { bande: camp }, stake: combatStakeRef('combat-deroute'),
  }));
  return [];
}

/** Compte les pertes neuves de chaque bande (tués ou réduits à 0 Blessure, par quelque voie que ce soit) et pèse chaque
 *  bande qui en compte ; rend les faits des fuites. Balayage de `checkBattleOver`, que toute résolution franchit.
 *  MSRC 14 l.163-165 */
export function peserLesBandes(get: Get, set: Set, battle: BattleState): EntreeDuJournal[] {
  return (Object.keys(battle.bandes ?? {}) as Camp[]).flatMap((camp) => {
    const bande = battle.bandes![camp]!;
    const neuves = membresDe(battle, camp).filter((c) => estUnePerte(c) && !bande.pertes.includes(c.id));
    if (!neuves.length) return [];
    bande.pertes.push(...neuves.map((c) => c.id));
    return peserLaBande(get, set, battle, camp);
  });
}

/** L'effectif de chaque camp présent à l'ouverture du combat, et ses pertes d'avant. MSRC 14 l.163-165 ; AU1 10 l.387 */
const figerLesBandes: CombatHook = {
  id: 'deroute-bandes',
  phase: 'onCombatStart',
  run: ({ battle }) => {
    const bandes: NonNullable<BattleState['bandes']> = {};
    for (const c of battle.combatants.filter((x) => estMembre(x) && !isOutOfAction(x))) {
      const camp = campOf(c);
      if (camp === 'neutre') continue;
      const bande = (bandes[camp] ??= { effectif: [], pertes: [] });
      bande.effectif.push(c.id);
      if (estUnePerte(c)) bande.pertes.push(c.id);
    }
    battle.bandes = bandes;
  },
};

/** Un sort qui vise une bande adverse au lanceur. MSRC 14 l.163 */
const sortContreLaBande: CombatHook = {
  id: 'deroute-sort',
  phase: 'onCastResolved',
  run: ({ get, set, battle, self, targets, sink }) => {
    if (!self || !targets?.length) return;
    for (const camp of Object.keys(battle.bandes ?? {}) as Camp[]) {
      if (camp !== campOf(self) && targets.some((c) => battle.bandes?.[camp]?.effectif.includes(c.id))) {
        for (const entree of peserLaBande(get, set, battle, camp)) sink(entree);
      }
    }
  },
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DEROUTE] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test raté fait fuir la bande. MSRC 14 l.163 ; LDB 13 l.19 */
    [DEROUTE]: (get, _set, step) => {
      const battle = get().battle;
      const camp = step.meta?.bande;
      if (!battle || !camp || !step.result || step.result.success) return {};
      return { applique: fuir(membresDe(battle, camp)) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  crochetsDeCombat: [figerLesBandes, sortContreLaBande],
} satisfies FragmentDeTables;
