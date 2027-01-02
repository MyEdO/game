/**
 * HOOKS DE CYCLE DE VIE de combat — couture d'extension calquée sur les appliers de cascade. MODULE
 * FEUILLE : n'importe RIEN de combat/ → pas de cycle. La machinerie (règles optionnelles, traits,
 * sorts…) se DÉCLARE dans les tables du jeu (`TablesDuJeu.crochetsDeCombat`, module `combat/roundHooks`) au lieu
 * d'éditer le monolithe combat/ ; le cœur ne connaît pas les features,
 * il DISPATCHE via `runCombatHooks`. L'activation passe par le registre de règles optionnelles
 * de la partie (`regle(enabledIf, catalogue)`).
 *
 * RÈGLE D'OR (la résolution de combat N'EST PAS atomique : `applyAttackResult` peut poser `pendingFateSave`
 * et SUSPENDRE) : un hook qui doit suspendre (modale/choix) POUSSE une étape de cascade (`pushCombatStep`,
 * comme deviation/choixDeclenche le font déjà) — il ne RETOURNE JAMAIS de valeur. Le bus `EVT.BATTLE_OVER`
 * (bus.ts, fire-and-forget) est réservé aux FX/audio : c'est un faux-ami pour un hook mutateur, à NE PAS
 * utiliser ici. Contrat de pureté/sérialisabilité IDENTIQUE à CascadeApplier : l'argument est l'état
 * (get/set), jamais une closure capturée dans un pending (snapshoté/transmis en coop).
 */
import type { Get, Set as SetFn } from './flowTypes';
import type { BattleState } from './etatDeBataille';
import type { Combatant, HitLocation, ItemInstance, Weapon } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import type { AttackResult } from '../engine/modeDeCombat';
import type { SpellData } from '../data';
import type { RegleOptionnelleId } from '../engine/policy';
import { regle } from '../data/schemas/catalogue/catalogue';
import type { EffectTrigger } from '../engine/flowCore';
import { tablesPosees } from './tablesPosees';
import { inBattleId } from './monde/combatants';

// Le moment du cycle de vie = un `EffectTrigger` (taxonomie UNIQUE, partagée avec les triggers de
// DONNÉES). Les hooks portés ici sont le rôle MACHINERIE de l'arène sur ce vocabulaire (tick de
// durées, zones, mort…) ; le contenu d'entité = `TriggeredEffect` data.

/** Contexte d'un hook : l'état (get/set) + les protagonistes du moment + un `sink(entree, c?)` pour
 *  journaliser. */
export interface CombatHookCtx {
  /** La fin de Round reprend après le crochet `apres`, et s'arrête derrière celui dont `suspend` dit qu'il a rendu la main. */
  reprise?: { apres?: string; suspend: (id: string) => boolean };
  get: Get;
  set: SetFn;
  battle: BattleState;
  /** Combattant concerné (acteur du tour, défenseur d'une attaque, lanceur d'un sort…) selon la phase. */
  self?: Combatant;
  /** Ceux que l'événement concerne (`CombatEventCtx.audience`) : à `onCombatStart`, ceux qui entrent en combat. */
  audience?: readonly Combatant[];
  target?: Combatant;
  /** Les cibles d'un sort résolu (`onCastResolved`). */
  targets?: readonly Combatant[];
  weapon?: Weapon;
  /** L'exemplaire dont se projette l'arme du coup (`onAttackResolved`), lu avant qu'un lancer ne l'ôte à son porteur. */
  objet?: ItemInstance;
  /** La munition que le coup a tirée (`onAttackResolved`), lue avant qu'il ne la consomme. */
  munition?: ItemInstance;
  /** Où porte la touche (`onHitTaken`). */
  location?: HitLocation;
  res?: AttackResult;
  /** Le sort lancé avec succès et non dissipé (`onCastResolved`). */
  sort?: SpellData;
  /** L'État gagné par `self` (`onGainCondition`). */
  etat?: string;
  /** Journalise une entrée (option : attribuée à un combattant). */
  sink: (entree: EntreeDuJournal, c?: Combatant) => void;
}

/** Un hook = une conséquence NOMMÉE d'une phase. `order` fixe sa position dans la séquence (les
 *  dépendances d'ordre RAW — ex. Frénésie avant psychologie, Destin avant décomptes — sont encodées
 *  par `order`). `enabledIf` = id d'une règle optionnelle (`policy`) ; absent = toujours actif. */
export interface CombatHook {
  id: string;
  phase: EffectTrigger;
  order?: number;
  enabledIf?: RegleOptionnelleId;
  run(ctx: CombatHookCtx): void;
}

/** Les hooks posés, par phase, triés par `order` croissant (tri STABLE : à `order` égal, l'ordre de
 *  déclaration). Indexés une fois par table posée. */
const parPhase = new WeakMap<readonly CombatHook[], Map<EffectTrigger, readonly CombatHook[]>>();
function hooksPosesDe(phase: EffectTrigger): readonly CombatHook[] {
  const crochets = tablesPosees().crochetsDeCombat;
  let index = parPhase.get(crochets);
  if (!index) {
    const tries = new Map<EffectTrigger, CombatHook[]>();
    for (const h of [...crochets].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
      const arr = tries.get(h.phase) ?? [];
      arr.push(h);
      tries.set(h.phase, arr);
    }
    index = tries;
    parPhase.set(crochets, index);
  }
  return index.get(phase) ?? [];
}

/** L'événement `phase` ouvre le combat ou ferme un Round : ce qu'il joue peut publier une nouvelle bataille, que la suite
 *  relit à l'état. */
export const relitLaBataille = (phase: EffectTrigger): boolean => phase === 'onCombatStart' || phase === 'onRoundEnd';

/** Joue les hooks d'un événement, dans l'ordre `order`, en sautant ceux dont la règle optionnelle
 *  `enabledIf` est inactive. SOURCE UNIQUE du dispatch machinerie — appelé par `emitCombatEvent`. */
export function runCombatHooks(phase: EffectTrigger, ctx: CombatHookCtx): void {
  const hooks = hooksPosesDe(phase);
  for (const h of hooks.slice(hooks.findIndex(({ id }) => id === ctx.reprise?.apres) + 1)) {
    if (h.enabledIf && !regle(h.enabledIf, ctx.get().catalogue)) continue;
    if (!relitLaBataille(phase)) { h.run(ctx); continue; }
    const courant = ctx.get().battle;
    if (!courant) return;
    h.run({ ...ctx, battle: courant, audience: ctx.audience?.map((c) => inBattleId(courant, c.id) ?? c) });
    if (ctx.reprise?.suspend(h.id)) return;
  }
}
