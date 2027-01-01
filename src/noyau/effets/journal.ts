import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeTableDone, PendingCascade } from '../pendings/cascade';
import type { RevealEntry } from '../pendings/critique';
import { revealToStep } from '../revealStep';
import type { FaitApplique } from '../../engine/faits';
import { pushStep, sequenceDuPiloteAContexteHorsCombat } from '../cascade';
import { sequenceDuPiloteImmediat } from '../sequenceOuverte';
import { ouvrirAuSlotLibre } from '../piloteDeCascade';
import type { BuiltCascadeStep } from '../stepBrand';
import { ev } from '../combatLog';
import type { CombatEvent } from '../combatLog';
import type { EntreeDuJournal } from '../../engine/journal';
import { refermer } from '../stateFields';

// Effets de scène/campagne (`Effect[]`) appliqués par le store : le grand `applyEffects`
// (setFlag/journal/dons/transitions/tests/soins…) + la brique de butin ATTRIBUABLE
// (`gearFromEffects`/`applyEffectsLoot`/`attribuerLaLigne`), les déclencheurs de zone
// (`checkTriggers`) et l'empilement des révélations en étapes d'affichage (`pushReveal`).
// Module FEUILLE — n'importe RIEN de combat/.

/**
 * SÉQUENCE D'ACCUEIL d'une révélation (#942 L8) — évaluée sur l'état qui reçoit l'étape :
 *  - `own` : la révélation ouvre SA séquence, quoi qu'il y ait en vol. La séquence en vol d'un AUTRE
 *    `purpose` est alors PARQUÉE par la doctrine du slot (`pushStep`/`startCascade`, noyau/cascade.ts)
 *    et reprend à la clôture — c'est ce que réclame la carte d'ENTRÉE DE ZONE, qui doit passer AVANT
 *    les Tests de Psychologie de rencontre déclenchés au même instant ;
 *  - une séquence EN VOL : la SIENNE — la révélation REJOINT l'hôte au lieu de le suspendre. C'est le
 *    cas dominant (en combat la séquence en vol EST celle de l'arène) et le seul correct quand la
 *    révélation est émise DEPUIS un applier de cette séquence : les trois tirages chaînés d'une
 *    mutation (`corruptionFlow`) sont suivis de « Mutation — X », qui doit s'appender et non parquer
 *    la séquence en cours de commit ; de même, un abordage qui s'ouvre PENDANT une séquence de voyage
 *    ne doit pas la faire parquer une seconde fois par sa propre révélation ;
 *  - slot libre EN COMBAT : la séquence du pilote immédiat qui applique l'étape, sinon `'combat'`, celle de l'arène ;
 *  - sinon : le `site` déclaré par l'appelant (l'entretien quotidien a le sien), à défaut `'affichage'`.
 * Lu tel quel par les lecteurs dont l'étape doit être JOUÉE par la séquence en vol. `pushReveal`, lui, ouvre
 * le `site` sous la séquence d'un pilote à contexte hors combat tenue au slot (`sequenceDuPiloteAContexteHorsCombat`).
 */
export const revealPurpose = (site: PendingCascade['purpose'], own: boolean) => (s: Jeu): PendingCascade['purpose'] =>
  own ? site : s.pendingCascade?.purpose ?? (s.battle ? sequenceDuPiloteImmediat() ?? 'combat' : site);

/** Empile une révélation en étape d'AFFICHAGE de cascade (`pushStep` : append à la séquence d'accueil,
 *  sinon elle l'ouvre). `purpose` = la séquence du SITE d'émission quand il en a une naturelle ;
 *  `own` = la révélation ne rejoint AUCUNE séquence en vol, elle ouvre la sienne (celle en vol est
 *  parquée puis reprise). Sous la séquence d'un pilote à contexte hors combat tenue au slot
 *  (`sequenceDuPiloteAContexteHorsCombat`, #4075), la révélation ouvre aussi la sienne : le pilote repris
 *  franchirait l'affichage sans fenêtre, alors qu'il la montre quand il joue l'étape lui-même (slot libre).
 *  Hors combat et hors de toute application, la séquence que la révélation OUVRE et qu'aucun siège ne tient se joue
 *  d'office (`ouvrirAuSlotLibre`, MyEdO/game#6612). ÉMETTEUR UNIQUE de toute révélation. */
export function pushReveal(
  get: Get,
  set: SetFn,
  entry: RevealEntry,
  opts?: { table?: CascadeTableDone; purpose?: PendingCascade['purpose']; own?: boolean; faits?: FaitApplique[] },
): void {
  const site = opts?.purpose ?? 'affichage';
  ouvrirAuSlotLibre(get, set, () => pushStep(set, (index) => revealToStep(entry, index, { table: opts?.table, faits: opts?.faits }),
    (s) => (sequenceDuPiloteAContexteHorsCombat(s) ? site : revealPurpose(site, !!opts?.own)(s))));
}

/** Vide la file d'entrées de journal différées (`pendingLogQueue`) → événements de combat. SOURCE
 *  UNIQUE : appelée JUSTE AVANT chaque couture qui réécrit `battle.log` (le `set` y replace `log` →
 *  les lignes poussées par un hook profond — `onGainCondition` ennemi/auto — seraient sinon clobberées).
 *  Clôt la file (set) et RENVOIE les événements pour que l'appelant les FOLDE dans le MÊME `log` réécrit
 *  (bon ordre, zéro double `set` sur `battle`). File vide → no-op (tableau vide, pas de `set`). */
export function drainPendingLog(get: Get, set: SetFn): CombatEvent[] {
  const q = get().pendingLogQueue;
  if (!q.length) return [];
  set(refermer('pendingLogQueue'));
  return q.map((e) => ev('detail', e.entree, e.cid));
}

/** Pousse les entrées d'un émetteur profond dans la file différée : SEUL à y ajouter ;
 *  `drainPendingLog` et `entreesDe` les en sortent. */
export function enfilerAuJournal(get: Get, set: SetFn, entrees: readonly EntreeDuJournal[], cid: string): void {
  if (entrees.length) set({ pendingLogQueue: [...get().pendingLogQueue, ...entrees.map((entree) => ({ entree, cid }))] });
}

/** Joue `jouer` et rend ses entrées, celles qu'il a mises en file comprises ; les entrées déjà en file y attendent toujours
 *  leur émetteur, à leur rang. */
export function entreesDe(get: Get, set: SetFn, jouer: () => readonly EntreeDuJournal[]): EntreeDuJournal[] {
  const enAttente = new Set(get().pendingLogQueue);
  const rendues = jouer();
  const file = get().pendingLogQueue;
  set({ pendingLogQueue: file.filter((e) => enAttente.has(e)) });
  return [...rendues, ...file.filter((e) => !enAttente.has(e)).map((e) => e.entree)];
}

/** Les entrées (`entreesDe`) d'un événement que `emettre` diffuse à `emitCombatEvent`, dont il lui tend le `sink`. */
export const entreesDeLEmission = (get: Get, set: SetFn, emettre: (sink: (entree: EntreeDuJournal) => void) => void): EntreeDuJournal[] =>
  entreesDe(get, set, () => {
    const dites: EntreeDuJournal[] = [];
    emettre((entree) => dites.push(entree));
    return dites;
  });

/** Pousse une ÉTAPE de séquence de combat déjà MINTÉE (`BuiltCascadeStep` — un constructeur de la
 *  porte `rollSeam`, ou `revealToStep`) : le cas `purpose:'combat'` de la primitive générique
 *  `pushStep` (noyau/cascade.ts). La variante FABRIQUE (`index` = position d'append) est celle de
 *  `pushStep` : un `kind` poussé PLUSIEURS fois dans la même séquence (relance d'Imparfaite, #942 L6)
 *  y prend un id unique. La fabrique peut rendre `undefined` — comme celle de `pushStep` : un
 *  constructeur de la porte qui REFUSE sa déclaration n'a aucune étape à donner, et l'index d'append
 *  n'est connu que dans le `set` atomique.
 *
 *  MURAGE (#1262 B4) : la marque est REQUISE ici — un littéral d'étape monté à la main ne compile
 *  plus. Les étapes de combat se déclarent aux portes (`pushBand`/`pushChoice`/`pushMono`/`pushTable`/
 *  `pushDisplay`/`ouvrirLEtape`), qui montent, surfacent et possèdent ; ce point d'entrée
 *  sert aux SEULES étapes déjà mintées par une fabrique tierce (bandes de `combat/triggeredTest`,
 *  révélations). */
export function pushCombatStep(set: SetFn, step: BuiltCascadeStep | ((index: number) => BuiltCascadeStep | undefined)): void {
  pushStep(set, step, 'combat');
}
