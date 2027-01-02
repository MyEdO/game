/**
 * L'IMPLÉMENTATION LÉGÈRE DU CONTRAT D'ORCHESTRATEUR (#1279) — celle qui joue les systèmes SIMPLES
 * sans cérémonie : un jeu de taverne opposé n'y coûte QUE son entrée de donnée, une poursuite n'y
 * déclare que sa manche et son réducteur. Le CONTRAT (ce qu'un système déclare : état, fabrique de
 * manche, clôture-sous-id) vit à côté, dans `sequenceContract.ts`, et ne connaît AUCUNE de ses
 * implémentations : un système lourd pourra en écrire une autre sans le toucher.
 *
 * CE QUE CETTE IMPLÉMENTATION POSSÈDE, et qu'aucun système ne recopie :
 *  - la LECTURE des définitions (`TablesDuJeu.sequences` : l'id est la donnée, la fonction est du TS
 *    déclaré — un état de séquence se snapshote en JSON, une closure y serait effacée en silence) ;
 *  - la PERSISTANCE de l'état entre les manches (slot `sequence`, snapshoté avec la partie) ;
 *  - le CYCLE ouvrir→clore→rouvrir : l'ouverture par les mints (`openSequence` — un littéral d'étape
 *    n'entre pas) et la résolution IMMÉDIATE quand aucune fenêtre n'est à montrer ;
 *  - l'ACCUMULATEUR PAR CAMP (`cumuls: Record<camp, total>` + `sequenceCumulDuCamp`, qui délègue au Test
 *    étendu canonique `extendedTestStep`) — jamais un `cumPlayer`/`cumOpponent` recopié par jeu ;
 *  - la FORMULE DE SCORE par camp (`TablesDuJeu.scoresDeSequence`, paramétrée par la donnée : `min` pour les
 *    poursuivis, `max` pour les poursuivants, `sum` pour une équipe) ;
 *  - le DÉPARTAGE D'ÉGALITÉ (`TablesDuJeu.departages`, paramétré par la donnée : Dominos
 *    NADJ 63 l.7, Boules NADJ 59 l.7) — jamais un branchement par id de jeu ;
 *  - la BORNE ANTI-BOUCLE (`SEQUENCE_MAX_ROUNDS`) : une séquence qui ne conclut pas S'ARRÊTE.
 *
 * DEUX PRIMITIVES RESTENT CHEZ ELLES tant qu'aucune manche ne les joue : la table par fourchette
 * (`findTableEntry`, `engine/tables.ts`) et les effets par manche (`applyOps`, `engine/ops.ts`). Elles
 * s'ajoutent à `SequenceParams` avec le système qui les exerce — le socle ne porte que du vocabulaire vivant.
 */
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { openSequence } from './rollSeam';
import {
  SEQUENCE_MAX_ROUNDS, SEQUENCE_HARD_MAX_ROUNDS, SEQUENCE_PURPOSE, SEQUENCE_BORNE,
  type SequenceDef, type SequenceParams, type SequenceState, type MancheClose, type EtatDeSequence,
} from './sequenceContract';
import { runCascadeImmediate } from './piloteDeCascade';
import { stepReady } from './jetDeLEtape';
import { sansLesGardes } from './gardesDuTest';
import { stepInteraction } from './interactionDEtape';
import { estJete } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { findTableEntry, findTableEntryIndex, tableOuverte } from '../engine/tables';
import { bonus, bonusDe } from '../engine/characteristics';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { campAdvantageHooks, perdreLElanDeLaManche } from './combat/advantagePool';
import { groupAdvantage } from '../engine/advantagePool';
import type { Combatant } from '../engine/types';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type {
  SequenceAbandon, SequenceRoundActors,
} from './sequenceContract';
import type {
  SequenceTableRow,
  SequencePotRow,
  SequencePotTurn,
  SequencePotOutcome,
  SequenceVolleyRow,
  SequenceVolleyRules,
  SequenceThrowTurn,
  SequenceThrowOutcome,
} from '../engine/sequenceVocab';
import { actorIn } from './monde/combatants';
import { acteurOuPnjDeScene } from './monde/sceneNpc';
import { adversaireDeLaPartie } from './soldeDuJet';
import { garderLesFichesDesPnj } from './combatPlacement';

import { tablesPosees, type FragmentDeTables, type PartDeTable } from './tablesPosees';
import type { DEPARTAGES, EFFETS_DE_POT, LANCERS, SCORES_DE_SEQUENCE } from '../engine/sequenceVocab';
import { jouerDesOps } from './effets/ops';
import { effectiveMovement } from '../engine/encumbrance';
import { refermer } from './stateFields';
import { extendedTestStep } from '../engine/testEtendu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** La définition de la séquence `seq`, déclarée par son module de DOMAINE (`TablesDuJeu.sequences`) sous son
 *  `definition`, ou `undefined` (état restauré d'une save dont l'id n'est plus une famille du jeu, famille de
 *  fixture d'un test). LECTEUR OUVERT : l'id vient de l'état ; la définition rangée sous un id reçoit la charge
 *  utile de cet id, ce que la table keyée par `definition` porte et que le type ne corrèle pas. */
export function sequenceDefOf<P>(seq: { readonly definition: string; readonly chargeUtile: P }): SequenceDef<P> | undefined {
  return (tablesPosees().sequences as unknown as Readonly<Record<string, SequenceDef<P> | undefined>>)[seq.definition];
}

/* ── FAMILLE (3) : FORMULE DE SCORE PAR CAMP ─────────────────────────────────────────────────────
 * Un camp rend UN nombre à partir des DR de ses participants. Poursuite (LDB 15 l.93) : les poursuivis
 * comptent leur DR le plus BAS, les poursuivants le plus HAUT. Middenball (NADJ 65 l.9) : la SOMME
 * de l'équipe. La formule est NOMMÉE en donnée (`params.score`), jamais un `if` par jeu.
 *
 * TABLE du jeu (`TablesDuJeu.scoresDeSequence`) : ce qu'on y lit est le nom d'une FORMULE (un rôle),
 * jamais l'identité d'une entrée de catalogue (garde `registry-id-branch`, doctrine #842). */
export type SequenceScore = (values: readonly number[]) => number;

/** Applique la formule de score du camp — formule inconnue : `sum` (aucun camp ne perd son score). */
export function sequenceScoreOf(formule: string | undefined, values: readonly number[]): number {
  const scores = tablesPosees().scoresDeSequence;
  const fn = (formule ? scores[formule] : undefined) ?? scores.sum;
  return fn(values);
}

/* ── FAMILLE (1bis) : DÉPARTAGE D'ÉGALITÉ DÉCLARÉ ────────────────────────────────────────────────
 * Deux camps à égalité : ce que le jeu en fait est un PARAMÈTRE (`params.tieBreak`), résolu par un
 * réducteur déclaré. `units-lowest` = Dominos (NADJ 63 l.7) ; `nul` = Boules (NADJ 59 l.7) ; `remise` =
 * L'Impératrice écarlate (NADJ 68 l.7), que le réducteur du domaine fait rejouer. MÊME forme
 * que les formules de score : ce qui indexe est le nom d'un DÉPARTAGE, pas un id. */
export interface SequenceTieSide {
  /** Le d100 obtenu — son chiffre des unités est le « dé d'unités » du départage. */
  roll: number;
  sl: number;
}
export type SequenceTieBreak = (a: SequenceTieSide, b: SequenceTieSide) => 'a' | 'b' | 'egalite' | 'remise';

/** Le chiffre des unités du d100 d'un camp, son « dé d'unités » : 100 → 0. NADJ 63 l.7 */
const chiffreDesUnites = (c: SequenceTieSide): number => c.roll % 10;

/** Ce que le départage DÉCLARÉ a lu de chaque camp, `mien` pour `a`, `sien` pour `b` — `undefined` s'il ne lit rien. */
export function departageLu(departage: string | undefined, a: SequenceTieSide, b: SequenceTieSide): { mien: number; sien: number } | undefined {
  const lu = departage ? tablesPosees().departages[departage]?.lu : undefined;
  return lu ? { mien: lu(a), sien: lu(b) } : undefined;
}

/** Départage une égalité selon le nom DÉCLARÉ. Aucun (ou inconnu) : l'égalité reste. */
export function resolveSequenceTie(departage: string | undefined, a: SequenceTieSide, b: SequenceTieSide): ReturnType<SequenceTieBreak> {
  const fn = departage ? tablesPosees().departages[departage]?.departage : undefined;
  return fn ? fn(a, b) : 'egalite';
}

/* ── FAMILLE (5) : MISE, POT, ABANDON, ÉLIMINATION ───────────────────────────────────────────
 * Un tour rend un TOTAL de dés ; la plage où il tombe déclare l'EFFET DE POT qui s'ensuit (`Al-zahr,
 * NADJ 55 l.7`). MÊME forme que les formules de score et les départages : ce qui indexe
 * est le nom d'un EFFET (un rôle), jamais l'identité d'une entrée de catalogue (garde
 * `registry-id-branch`, doctrine #842). Les effets sont PURS : ils lisent le tour, ils rendent des
 * conséquences — le réducteur du domaine tient les bourses, les joueurs et l'ordre du tour. */
export type SequencePotEffectFn = (turn: SequencePotTurn) => SequencePotOutcome;

/** La PLAGE du total qui couvre ce tour, ou `undefined` si la séquence ne déclare aucun pot. Lue par
 *  la primitive PARTAGÉE du dépôt (`findTableEntry`) — aucun `find` par fourchette n'est réécrit. */
export function sequencePotRow(params: SequenceParams, total: number): SequencePotRow | undefined {
  const rows = params.pot?.rows;
  return rows?.length ? findTableEntry([...rows], total) : undefined;
}

/** Ce qui se garde des dés `faces` : `n` d'entre eux, une entrée par total, du plus petit au plus grand. NADJ 55 l.9 */
export function gardesDuTour(faces: readonly number[], n: number): { des: number[]; total: number }[] {
  const mains = (reste: readonly number[], k: number): number[][] => (k === 0 ? [[]] : reste.flatMap((f, i) => mains(reste.slice(i + 1), k - 1).map((m) => [f, ...m])));
  const parTotal = new Map(mains(faces, n).map((des) => [des.reduce((a, b) => a + b, 0), des] as const));
  return [...parTotal].map(([total, des]) => ({ des, total })).sort((a, b) => a.total - b.total);
}

/** CONSÉQUENCES d'un tour : la plage trouvée, puis son effet DÉCLARÉ, appelé avec le PARAMÈTRE de
 *  cette plage (`mises`, défaut 1) — l'appelant ne le lit pas, la donnée le porte. Plage ou effet
 *  inconnus : aucune conséquence (jamais un repli qui invente une sortie ou un gain). */
export function resolveSequencePotTurn(
  params: SequenceParams,
  turn: Omit<SequencePotTurn, 'mises'>,
): { row?: SequencePotRow; outcome: SequencePotOutcome } {
  const row = sequencePotRow(params, turn.roll);
  const fn = row ? tablesPosees().effetsDePot[row.potEffectId] : undefined;
  return { ...(row ? { row } : {}), outcome: fn ? fn({ ...turn, mises: row?.mises ?? 1 }) : {} };
}

/* ── FAMILLE (7) : VOLÉE — CE QUE RAPPORTE UN LANCER ─────────────────────────────────────────────
 * Un passage rend N lancers ; chaque lancer rapporte ce que son EFFET DÉCLARÉ dit qu'il rapporte
 * (`SequenceVolleyRules.gain`, et ses formes exceptionnelles `critique`/`maladresse`/`depassement`).
 * MÊME forme que les formules de score, les départages et les effets de pot : ce qui indexe
 * est le nom d'un EFFET (un rôle), jamais l'identité d'une entrée de catalogue (garde
 * `registry-id-branch`, doctrine #842). Les effets sont PURS : ils lisent le lancer, ils rendent un
 * gain — le réducteur du domaine tient les camps, les passages et les scores. */
export type SequenceThrowFn = (turn: SequenceThrowTurn) => SequenceThrowOutcome;

/** La LIGNE que DÉSIGNE une grandeur (`pick: 'reserve'`), avec son rang — `{}` si la séquence n'en
 *  déclare aucune, ou si aucune plage ne la couvre. Lue par la primitive PARTAGÉE du dépôt
 *  (`findTableEntryIndex`) — aucun `find` par fourchette n'est réécrit. */
export function sequenceThrowRow(rules: SequenceVolleyRules, valeur: number): { row?: SequenceVolleyRow; rowIndex?: number } {
  const plages = (rules.rows ?? []).filter((r): r is SequenceVolleyRow & { min: number; max: number } => r.min != null && r.max != null);
  if (!plages.length) return {};
  const i = findTableEntryIndex([...plages], valeur);
  return i < 0 ? {} : { row: plages[i], rowIndex: rules.rows!.indexOf(plages[i]) };
}

/** CE QUE RAPPORTE un lancer : l'effet de sa forme (Critique, Maladresse, ordinaire), appelé avec le
 *  tour. Effet inconnu ou non déclaré : aucun gain (jamais un repli qui invente un score). */
export function resolveSequenceThrow(rules: SequenceVolleyRules, turn: SequenceThrowTurn): SequenceThrowOutcome {
  const nom = turn.critique && rules.critique ? rules.critique
    : turn.maladresse && rules.maladresse ? rules.maladresse
      : rules.gain;
  const fn = nom ? tablesPosees().lancers[nom] : undefined;
  return fn ? fn({ ...turn, libre: turn.libre ?? rules.libre }) : {};
}

/** CE QUE DEVIENT un gain face à la cible EXACTE déclarée : le dépasser déclenche l'effet DÉCLARÉ
 *  (`depassement`). Sans cible ni effet, le gain passe tel quel — le socle n'invente rien. */
export function sequenceThrowGain(rules: SequenceVolleyRules, turn: SequenceThrowTurn, gain: number): SequenceThrowOutcome {
  if (rules.exact == null || turn.points + gain <= rules.exact) return { gain };
  const fn = rules.depassement ? tablesPosees().lancers[rules.depassement] : undefined;
  return fn ? fn({ ...turn, gain }) : { gain };
}

/** BORNE en manches d'une volée : ses passages (déclarés par la règle, ou l'unité de borne quand la
 *  règle n'en fixe aucun) × lanceurs × lancers — une manche de cette famille n'est QU'UN lancer. La
 *  ligne CHOISIE par le lanceur en coûte une seconde (la décision précède le jet, et personne ne
 *  lance avant d'avoir dit ce qu'il vise), et le choix de la formule (`auxPoints`) une de plus. 0 si la séquence ne déclare aucun passage : la borne du
 *  socle s'applique alors. */
export function sequenceVolleyRounds(rules: SequenceVolleyRules, lanceurs: number): number {
  const passages = Math.max(rules.auxPoints?.manches ?? 0, rules.manches ?? rules.manchesBorne ?? 0);
  const parLancer = rules.pick === 'choix' ? 2 : 1;
  return passages > 0 ? passages * Math.max(1, lanceurs) * Math.max(1, rules.throws) * parLancer + (rules.auxPoints ? 1 : 0) : 0;
}

/* ── FAMILLE (1) : ACCUMULATEUR PAR CAMP ─────────────────────────────────────────────────────────*/

/** Un pas de cumul POUR UN CAMP — délègue au Test étendu canonique (`extendedTestStep`,
 *  LDB 12 l.170-179 ; CRB 076 l.111-113). Le socle
 *  l'appelle UNE FOIS PAR CAMP sur le MÊME état : aucun jeu ne tient deux compteurs jumeaux. */
export function sequenceCumulDuCamp<P>(
  seq: SequenceState<P>,
  camp: string,
  r: { success: boolean; sl: number; isDouble: boolean },
  cat: Catalogue,
): { total: number; done: boolean; echoue: boolean } {
  return extendedTestStep(seq.cumuls[camp] ?? 0, r, seq.parametres.target ?? Number.POSITIVE_INFINITY, getTestPolicy(cat));
}

/** Les cumuls de TOUS les camps après leur manche — un seul appel, un Record neuf. */
export function sequenceCumulsDeLaManche<P>(
  seq: SequenceState<P>,
  rounds: Record<string, { success: boolean; sl: number; isDouble: boolean }>,
  cat: Catalogue,
): { cumuls: Record<string, number>; atteints: string[]; perdants: string[] } {
  const cumuls: Record<string, number> = { ...seq.cumuls };
  const atteints: string[] = [];
  const perdants: string[] = [];
  for (const [camp, r] of Object.entries(rounds)) {
    const step = sequenceCumulDuCamp(seq, camp, r, cat);
    cumuls[camp] = step.total;
    if (step.done) atteints.push(camp);
    if (step.echoue) perdants.push(camp); // CRB 076 l.113
  }
  return { cumuls, atteints, perdants };
}

/* ── FAMILLE (2) : TABLE DE SCORE PAR PLAGE DE DR ────────────────────────────────────────────────
 * Le foyer des tables est la DONNÉE (`params.table`) ; la lecture est la primitive PARTAGÉE du
 * dépôt (`findTableEntry`, `engine/tables.ts`) — aucun jeu ne réécrit un `find` par fourchette. */

/** L'entrée de table couvrant ce DR, ou `undefined` si la séquence n'en déclare aucune. */
export function sequenceTableRow(params: SequenceParams, sl: number): SequenceTableRow | undefined {
  const table = params.table;
  return table?.length ? findTableEntry(tableOuverte(table), sl) : undefined;
}

/* ── FAMILLE (3bis) : BONUS DE CARACTÉRISTIQUE AJOUTÉ AU DR ──────────────────────────────────────*/

/** Bonus de Caractéristique DÉCLARÉ (`params.drBonus`) d'un porteur, 0 sans déclaration. La
 *  Caractéristique est lue à l'accesseur CANONIQUE (`bonusDe`) : États, séquelles et passifs y
 *  sont compris — un bras de fer se joue avec la Force qu'on a ce soir-là, pas celle de la fiche
 *  (`LDB 16`). Un camp ABSTRAIT n'a pas de Combatant : son Bonus se lit sur la valeur nue que la
 *  table lui donne (chiffre des dizaines, `engine/characteristics.bonus`). */
export function sequenceDrBonus(params: SequenceParams, actor: Combatant | undefined, valeurNue?: number, cat: Catalogue = catalogueDuProcessus()): number {
  if (!params.drBonus) return 0;
  if (params.drBonus === 'mouvement') return actor ? effectiveMovement(actor, cat) : 0;
  return actor ? bonusDe(actor, params.drBonus, undefined, cat) : bonus(valeurNue ?? 0);
}

/* ── FAMILLE (4) : EFFETS PAR MANCHE ─────────────────────────────────────────────────────────────
 * Le socle DÉCLENCHE ce que la donnée DÉCLARE (`params.rounds`), `applyOps` exécute : aucune op
 * n'est écrite ici, aucun jeu n'est nommé. */

/** Intervalle d'attrition EFFECTIF pour un porteur (nombre fixe, ou son Bonus de Caractéristique) —
 *  0 (ou moins) = aucune attrition possible pour lui. */
export function sequenceAttritionEvery(params: SequenceParams, actor: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const every = params.rounds?.attritionEvery;
  if (every == null) return 0;
  if (typeof every === 'number') return every;
  return actor ? bonusDe(actor, every.charBonus, undefined, cat) : 0;
}

/**
 * Applique les ops DÉCLARÉES d'une manche : `winner` aux vainqueurs de la manche, `attrition` à tous
 * les porteurs dont l'intervalle échoit à cette manche. Les porteurs sont NOMMÉS PAR ID (résolus ici : `actorIn`
 * pour le vainqueur, `acteurOuPnjDeScene` pour l'attrition, qui atteint le PNJ de scène hors rencontre) : c'est le
 * socle qui déclenche, le réducteur du domaine reste PUR. Rend les lignes.
 *
 * `conclut` = la manche a CONCLU la séquence. L'ATTRITION ne s'y applique pas : elle est le prix des
 * manches qui PASSENT sans que la partie se décide (« Pour chaque Bonus d'Endurance tours qui passent
 * sans que personne n'ait gagné », NADJ 57 l.7) — la manche qui donne un vainqueur n'est pas de
 * celles-là. C'est un invariant de la FAMILLE, tenu ICI : aucun client n'a à s'en souvenir. Les ops de
 * `winner`, elles, tombent aussi sur la manche conclusive (le vainqueur du tour reste le vainqueur du
 * tour, NADJ 57 l.7). Sous `SequenceParams.avantage`, hors Avantage de groupe, les pertes d'élan de la manche : tout aux
 * perdants (`opposeDeMeleePerdu`), et à qui a raté son Test de Corps à corps (`meleeRate`), 1 aux autres
 * non-vainqueurs (`finDeRound`). LDB 14 l.217 ; CRB 037 l.17 ; AA 84 l.41-43.
 */
export function sequenceRoundOps<P>(
  get: Get,
  set: Set,
  seq: SequenceState<P>,
  round: number,
  targets: SequenceRoundActors,
  conclut = false,
): EntreeDuJournal[] {
  const decl = seq.parametres.rounds ?? {};
  const porteur = (id: string): Combatant | undefined => actorIn(get(), id);
  const lines: EntreeDuJournal[] = [];
  const appliquer = (ops: readonly GameOp[] | undefined, ids: readonly string[] | undefined): void => {
    if (!ops?.length) return;
    for (const id of ids ?? []) {
      const c = porteur(id);
      if (c) lines.push(...jouerDesOps(get, set, c, ops, { idNeuf: get().forgerUnId, caster: c, auteurId: c.id, source: seq.parametres.source, ...campAdvantageHooks(get) }));
    }
  };
  appliquer(decl.winner, targets.vainqueurs);
  if (seq.parametres.avantage && !groupAdvantage(get().catalogue)) {
    const pertes = [...new Set([...(targets.perdants ?? []), ...(targets.corpsACorpsRates ?? [])])].flatMap((id) => {
      const c = porteur(id);
      return c ? [{ c, regles: [...(targets.perdants?.includes(id) ? ['opposeDeMeleePerdu' as const] : []), ...(targets.corpsACorpsRates?.includes(id) ? ['meleeRate' as const] : [])] }] : [];
    });
    const autres = (targets.tous ?? []).filter((id) => !targets.vainqueurs?.includes(id) && !targets.perdants?.includes(id)).flatMap((id) => porteur(id) ?? []);
    lines.push(...perdreLElanDeLaManche(get, pertes, autres, seq.parametres.source));
  }
  // L'attrition frappe aussi le PNJ de scène (`acteurOuPnjDeScene`), dont la fiche se garde, et l'adversaire que porte la
  // partie (`adversaireDeLaPartie`) ; l'Avantage d'un camp sans
  // fiche reste à la charge utile du domaine (`TavernPayload.advantage`). #2333
  const user = (id: string, ops: readonly GameOp[], echoit: (c: Combatant) => boolean): void => {
    const deLaPartie = adversaireDeLaPartie(get(), id);
    const c = deLaPartie ?? acteurOuPnjDeScene(get(), id, null);
    if (!c || !echoit(c)) return;
    lines.push(...jouerDesOps(get, set, c, ops, { idNeuf: get().forgerUnId, caster: c, auteurId: c.id, source: seq.parametres.source }));
    if (!deLaPartie && !actorIn(get(), id)) garderLesFichesDesPnj(get, set, [c]);
  };
  for (const id of decl.echec ? targets.enEchec ?? [] : []) user(id, decl.echec!.ops, () => true);
  for (const id of decl.attrition?.length && !conclut ? targets.tous ?? [] : []) {
    user(id, decl.attrition!, (c) => { const every = sequenceAttritionEvery(seq.parametres, c, get().catalogue); return every > 0 && round % every === 0; });
  }
  return lines;
}

/* ── FAMILLE (6) : PHASES (mi-temps) ─────────────────────────────────────────────────────────────*/

/** Découpe d'une manche en PHASES déclarées : la phase courante (1-based), son rang interne, et si
 *  c'est la DERNIÈRE manche prévue. Sans déclaration : une seule phase, jamais la dernière. */
export function sequencePhaseOf(params: SequenceParams, round: number): {
  phase: number; count: number; roundInPhase: number; rounds: number; total: number; last: boolean;
} {
  const ph = params.phases;
  if (!ph || ph.count < 1 || ph.rounds < 1) {
    return { phase: 1, count: 1, roundInPhase: round, rounds: 0, total: 0, last: false };
  }
  const total = ph.count * ph.rounds;
  const borne = Math.max(1, Math.min(round, total));
  return {
    phase: Math.min(ph.count, Math.floor((borne - 1) / ph.rounds) + 1),
    count: ph.count,
    roundInPhase: ((borne - 1) % ph.rounds) + 1,
    rounds: ph.rounds,
    total,
    last: round >= total,
  };
}

/* ── LE CYCLE : ouvrir → clore → rouvrir/dénouer ─────────────────────────────────────────────────*/

/** Borne EFFECTIVE de manches : celle que la séquence DÉCLARE (`maxRounds`) ou, à défaut, celle du
 *  socle — toujours ramenée sous le plafond absolu du contrat. Une séquence à PHASES (famille 6)
 *  borne AUSSI au total qu'elle déclare : ses mi-temps ne se jouent pas indéfiniment. */
function borneOf(params: SequenceParams): number {
  const total = sequencePhaseOf(params, 1).total;
  return Math.min(
    params.maxRounds ?? SEQUENCE_MAX_ROUNDS,
    total > 0 ? total : SEQUENCE_HARD_MAX_ROUNDS,
    SEQUENCE_HARD_MAX_ROUNDS,
  );
}

/**
 * DÉMARRE une séquence : pose son état PUIS ouvre la 1ʳᵉ manche. `definition` doit être déclarée (un id
 * inconnu ne pose rien — mieux vaut aucune séquence qu'une séquence qu'aucun réducteur ne clôt).
 */
export function startSequence<P>(
  get: Get, set: Set,
  init: { definition: string; parametres?: SequenceParams; chargeUtile: P; cumuls?: Record<string, number> },
): void {
  if (!sequenceDefOf(init)) {
    console.error(`[sequence] définition « ${init.definition} » inconnue — aucune séquence ouverte.`);
    return;
  }
  const ouverte = get().sequence;
  if (ouverte) {
    console.error(`[sequence] « ${init.definition} » refusée : « ${ouverte.definition} » est en cours.`);
    return;
  }
  const state: SequenceState<P> = {
    definition: init.definition, manche: 0, cumuls: init.cumuls ?? {}, parametres: init.parametres ?? {}, chargeUtile: init.chargeUtile,
  };
  set({ sequence: state as EtatDeSequence });
  openSequenceRound(get, set);
}

/** La séquence EN COURS, typée par son domaine (le socle ne vérifie pas la charge : elle est à lui). */
export function activeSequence<P>(get: Get<Jeu>): SequenceState<P> | null {
  return (get().sequence as SequenceState<P> | null) ?? null;
}

/** Met à jour la charge utile de la séquence en cours (le domaine possède `chargeUtile`, pas le socle). */
export function setSequenceChargeUtile<P>(get: Get, set: Set, chargeUtile: P): void {
  const seq = activeSequence<P>(get);
  if (!seq) return;
  set({ sequence: { ...seq, chargeUtile } as EtatDeSequence });
}

/**
 * Met à jour l'ACCUMULATEUR PAR CAMP de la séquence en cours EN COURS DE MANCHE — la porte du socle
 * pour ce que le réducteur de clôture ne peut pas rendre : une étape APPENDÉE à la fenêtre (la
 * sanction d'un lanceur, `SequenceParams.throwerPenalty`) compte AVANT que la manche ne se close, et
 * son applier n'a pas de verdict à rendre. Jumelle de `setSequenceChargeUtile`, sur le champ que possède
 * le SOCLE : c'est ce qui évite qu'un système ne se remette à tenir son compteur dans sa charge utile.
 */
export function setSequenceCumuls(get: Get, set: Set, cumuls: Record<string, number>): void {
  const seq = activeSequence(get);
  if (!seq) return;
  set({ sequence: { ...seq, cumuls } as EtatDeSequence });
}

/** Retire la séquence en cours (dénouement, abandon) — sans dénouer : l'appelant joue sa suite. */
export function clearSequence(set: Set): void {
  set(refermer('sequence'));
}

/**
 * OUVRE la manche suivante : incrémente le rang, demande sa déclaration au domaine, l'ouvre par la
 * porte des mints (`openSequence`). Une manche `immediate` (aucune fenêtre à montrer) est résolue
 * d'office et CLOSE dans la foulée, sauf au vrai choix qu'un de ses appliers offre à un siège
 * (`cascade.attendUnVraiChoix`, MyEdO/game#7854).
 * Déclaration `undefined` = plus aucun participant : la séquence s'éteint (état retiré).
 */
export function openSequenceRound(get: Get, set: Set): void {
  const seq = activeSequence(get);
  if (!seq) return;
  const def = sequenceDefOf(seq);
  if (!def) { clearSequence(set); return; }
  const next: SequenceState = { ...seq, manche: seq.manche + 1 };
  const manche = def.manche(get, next);
  if (!manche || !manche.steps.length) { clearSequence(set); return; }
  if (manche.chargeUtile !== undefined) next.chargeUtile = manche.chargeUtile;
  set({ sequence: next as EtatDeSequence });
  // Résolue sur place (manche `immediate`, ou porte rendue en branche I) : la manche se CLÔT ici ; une
  // fenêtre ouverte ou un pilote interrompu (`undefined`) laisse la clôture à `dispatchCascadeDone`.
  const resolues = manche.immediate
    ? runCascadeImmediate(get, set, [...manche.steps], { title: manche.title, purpose: SEQUENCE_PURPOSE, arret: 'vraisChoix' })
    : openSequence(get, set, {
      title: manche.title,
      ...(manche.icon ? { icon: manche.icon } : {}),
      purpose: SEQUENCE_PURPOSE,
      steps: manche.steps,
    });
  if (!resolues) return;
  closeSequenceRound(get, set, { participants: resolues });
}

/**
 * CLÔT la manche jouée : passe les rangées closes, sans leurs gardes (`sansLesGardes`), au RÉDUCTEUR du domaine, applique son verdict
 * (cumuls/charge), puis ROUVRE ou DÉNOUE. La BORNE est tenue ICI, une fois pour tous les jeux : un
 * verdict « continue » à la borne devient une fin sur l'issue réservée `SEQUENCE_BORNE`.
 */
export function closeSequenceRound(get: Get, set: Set, mancheClose: MancheClose): void {
  const seq = activeSequence(get);
  if (!seq) return;
  const def = sequenceDefOf(seq);
  if (!def) { clearSequence(set); return; }
  // Manche ABANDONNÉE avant tout jet (LDB 12 l.176) : elle n'est pas jouée — aucun réducteur, et le
  // dénouement compte les manches jouées, celle-ci exclue.
  if (seq.abandon !== undefined && !mancheClose.participants.some(jetPose)) {
    clearSequence(set);
    def.denouer?.(get, set, { ...seq, manche: seq.manche - 1 }, seq.abandon);
    return;
  }
  const { steps: participants } = sansLesGardes({ steps: mancheClose.participants, index: -1 }, get().catalogue);
  const verdict = def.clore({ get, seq, mancheClose: { ...mancheClose, participants } });
  const apres: SequenceState = {
    ...seq,
    ...(verdict.cumuls ? { cumuls: verdict.cumuls } : {}),
    ...(verdict.chargeUtile !== undefined ? { chargeUtile: verdict.chargeUtile } : {}),
  };
  const borne = verdict.suite === 'poursuivre' && apres.manche >= borneOf(apres.parametres);
  // EFFETS DE MANCHE (famille 4) : le socle DÉCLENCHE ce que la donnée déclare, sur les porteurs que
  // le verdict NOMME — le réducteur du domaine, lui, ne mute rien. La manche qui CONCLUT (verdict de
  // fin, ou borne atteinte) est dite comme telle : l'attrition ne frappe que les manches qui passent.
  const effets = verdict.porteurs
    ? sequenceRoundOps(get, set, apres, apres.manche, verdict.porteurs, verdict.suite === 'fin' || borne)
    : [];
  for (const l of [...(verdict.log ?? []), ...effets]) get().ecrireAuJournal(l);
  const deLEffet = verdict.suite === 'poursuivre' ? def.issueDesEffets?.(get, apres) : undefined;
  for (const l of deLEffet?.log ?? []) get().ecrireAuJournal(l);
  // Fin de la séquence : son issue, celle de ses effets, sinon l'abandon demandé (`SequenceState.abandon`), sinon la borne.
  const outcome = verdict.suite === 'fin' ? verdict.issue : deLEffet ? deLEffet.issue : seq.abandon ?? (borne ? SEQUENCE_BORNE : undefined);
  if (outcome === undefined) {
    set({ sequence: apres as EtatDeSequence });
    openSequenceRound(get, set);
    return;
  }
  if (outcome === SEQUENCE_BORNE) get().ecrireAuJournal(entreeDeJalon({ flux: 'sequence', moment: 'borne', tours: borneOf(apres.parametres) }));
  clearSequence(set);
  def.denouer?.(get, set, apres, outcome);
}

/** Un jet de l'étape est POSÉ : Test, table ou dé résolu ; sur une bande, les rangées INTERACTIVES
 *  seules (une rangée témoin naît roulée, `cascade.ts` ouverture), toutes si la bande n'en a aucune.
 *  Choix, quantité, affichage : aucun jet. */
function jetPose(s: CascadeStep): boolean {
  if (s.target != null) return estJete(s.result);
  if (s.table) return s.table.result != null;
  if (s.de) return s.de.result != null;
  if (!s.participants) return false;
  const joueurs = s.participants.filter((r) => r.interactive !== false);
  return (joueurs.length ? joueurs : s.participants).some((r) => estJete(r.result));
}

/** La manche en cours est ENTAMÉE : un jet d'une étape ouverte (index ≤ curseur) est posé. LDB 12 l.176. */
function mancheEntamee(pc: PendingCascade): boolean {
  return pc.participants.slice(0, pc.cursor + 1).some(jetPose);
}

/** L'ABANDON de la séquence en cours (`SequenceDef.abandon`) et, s'il est FERMÉ, sa raison (`refus`) —
 *  `null` sans séquence, quand sa définition n'en déclare pas, ou quand la fenêtre ouverte n'est pas
 *  celle de la séquence (étape hébergée). Fermé : déjà DEMANDÉ (il attend la clôture de la manche),
 *  fermé par la déclaration du domaine (son `refus`), ou manche entamée sans être résolue
 *  (LDB 12 l.176, NADJ 64 l.7) — la raison dit alors la nature de l'étape due (`stepInteraction`). UNE
 *  lecture, pour la fenêtre ET pour l'action. */
export function sequenceAbandonEtatOf(get: Get<Jeu>): SequenceAbandon | null {
  const seq = activeSequence(get);
  const pc = get().pendingCascade;
  if (!seq || pc?.purpose !== SEQUENCE_PURPOSE) return null;
  const entamee = mancheEntamee(pc);
  const abandon = sequenceDefOf(seq)?.abandon?.(seq, { etat: get(), participants: pc.participants, entamee });
  if (!abandon) return null;
  if (seq.abandon !== undefined) return { ...abandon, refus: { motif: 'abandonDemande' } };
  if (abandon.refus !== undefined) return abandon;
  const due = pc.participants.find((s) => !stepReady(s, get()));
  if (!due || !entamee) return abandon;
  const interaction = stepInteraction(due);
  return { ...abandon, refus: { motif: interaction === 'choix' || interaction === 'quantite' ? 'abandonChoixEnCours' : 'abandonEntreDeuxTests' } };
}

/** L'abandon OFFERT (`sequenceAbandonEtatOf` ouvert), `null` sinon. */
export function sequenceAbandonOf(get: Get<Jeu>): SequenceAbandon | null {
  const etat = sequenceAbandonEtatOf(get);
  return etat && etat.refus === undefined ? etat : null;
}

/** ABANDON de la séquence en cours (le joueur renonce) : POSE la demande (`SequenceState.abandon`), que
 *  les gestes du joueur portent jusqu'à la clôture de la manche (`pasVersLAbandon`) — UNE queue de
 *  clôture, celle de toute cascade. `closeSequenceRound` joue l'abandon au lieu de rouvrir : la manche
 *  résolue se clôt, étapes dues comprises ; la manche sans jet posé n'est pas jouée. Le domaine joue
 *  son dénouement sur l'issue que SA déclaration d'abandon nomme. */
export function abandonSequence(get: Get, set: Set): void {
  const seq = activeSequence(get);
  const abandon = sequenceAbandonOf(get);
  if (!seq || !abandon) return;
  set({ sequence: { ...seq, abandon: abandon.issue } as EtatDeSequence });
}

/** Le geste du joueur qui rapproche la clôture d'une manche dont l'abandon est DEMANDÉ : `'suivant'`
 *  (l'étape courante est prête), `'terminer'` (bilan, ou manche sans jet posé : elle se ferme sans être
 *  jouée), `null` (pas de demande, ou une étape due attend le joueur). */
export function pasVersLAbandon(get: Get): 'suivant' | 'terminer' | null {
  const pc = get().pendingCascade;
  if (activeSequence(get)?.abandon === undefined || pc?.purpose !== SEQUENCE_PURPOSE) return null;
  if (!mancheEntamee(pc)) return 'terminer';
  const cur = pc.participants[pc.cursor];
  if (!cur) return 'terminer';
  return stepReady(cur, get()) ? 'suivant' : null;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  scoresDeSequence: {
    min: (v) => (v.length ? Math.min(...v) : 0),
    max: (v) => (v.length ? Math.max(...v) : 0),
    sum: (v) => v.reduce((n, x) => n + x, 0),
    first: (v) => v[0] ?? 0,
  } satisfies PartDeTable<'scoresDeSequence', typeof SCORES_DE_SEQUENCE>,
  departages: {
    /** L'égalité reste une égalité. */
    nul: { departage: () => 'egalite' },
    /** La manche se rejoue contre une nouvelle mise. NADJ 68 l.7 */
    remise: { departage: () => 'remise' },
    /** NADJ 63 l.7 */
    'units-lowest': { lu: chiffreDesUnites, departage: (a, b) => {
      const ua = chiffreDesUnites(a);
      const ub = chiffreDesUnites(b);
      return ua < ub ? 'a' : ub < ua ? 'b' : 'egalite';
    } },
  } satisfies PartDeTable<'departages', typeof DEPARTAGES>,
  effetsDePot: {
    /** Le joueur RAFLE le pot et remporte la manche (`NADJ 55 l.7`). */
    'rafle-le-pot': () => ({ wins: true }),
    /** Le joueur REPREND `mises` mises dans le pot (`NADJ 55 l.7`) — le pot ne rend jamais plus qu'il
     *  ne contient. */
    'reprend-mise': (t) => ({ takes: Math.min(t.ante * t.mises, t.pot) }),
    /** Le total ATTEINT la cible (manche remportée) ou la PASSE au joueur suivant (`NADJ 55 l.7`). */
    'cible-ou-passe': (t) => (t.roll === t.target ? { wins: true } : { target: t.roll }),
    /** Le joueur REMET `mises` mises au pot, ou ABANDONNE la manche (`NADJ 55 l.7`). */
    'remise-ou-abandon': (t) => ({ choose: true, owes: t.ante * t.mises }),
    /** Le joueur QUITTE la manche (`NADJ 55 l.7`). */
    'quitte-la-manche': () => ({ out: true }),
  } satisfies PartDeTable<'effetsDePot', typeof EFFETS_DE_POT>,
  lancers: {
    /** Le DR du lancer, jamais négatif — sans égard à ce qu'il reste à prendre. */
    dr: (t) => ({ gain: Math.max(0, t.sl) }),
    /** Le DR du lancer, ÉCRÊTÉ à la réserve restante : on ne prend pas plus qu'il n'y a (`NADJ 58 l.9`). */
    'dr-ecrete': (t) => ({ gain: Math.max(0, Math.min(t.sl, t.reserve ?? t.sl)) }),
    /** TOUTE la réserve restante (`NADJ 58 l.9`). */
    'toute-la-reserve': (t) => ({ gain: t.reserve ?? 0 }),
    /** Les points de la LIGNE désignée, sur une réussite (`NADJ 60 l.7`). */
    'points-de-la-ligne': (t) => ({ gain: t.success ? (t.row?.points ?? 0) : 0 }),
    /** Les points de la ligne SUIVANTE de la table (`NADJ 60 l.7`) — la dernière ligne n'en a pas de
     *  suivante : elle rend la sienne. */
    'points-de-la-ligne-suivante': (t) => ({
      gain: t.rows[(t.rowIndex ?? -1) + 1]?.points ?? t.row?.points ?? 0,
    }),
    /** Les CHIFFRES du dé : sur une réussite, le lanceur tranche entre unités, dizaines et leurs dizaines ;
     *  sur un échec, le chiffre des unités (`NADJ 62 l.7`) ; les unités varient de l'écart permis, de 1 à 10 (`NADJ 62 l.9`). */
    'chiffres-du-de': (t) => {
      const lues = t.roll % 10;
      const ecart = t.ecartDesUnites;
      const unites = [lues, ...(ecart ? [lues - ecart, lues + ecart].map((n) => Math.min(10, Math.max(1, n))) : [])];
      const dizaines = Math.floor(t.roll / 10) % 10;
      const gains = [...new Set(t.success ? [...unites, dizaines].flatMap((n) => [n, n * 10]) : unites)].sort((a, b) => a - b);
      return t.success || ecart ? { choix: gains } : { gain: lues };
    },
    /** Un gain que le lanceur fixe LIBREMENT dans la plage déclarée (`NADJ 62 l.7`) — la PLAGE est
     *  rendue telle quelle (`libre`), jamais énumérée : c'est une SAISIE, pas une liste de valeurs. */
    'gain-au-choix': (t) => (t.libre ? { libre: t.libre } : {}),
    /** Aucun gain (`NADJ 62 l.7`). */
    'aucun-gain': () => ({ gain: 0 }),
    /** Aucun gain, et le PASSAGE s'arrête là (`NADJ 62 l.7`). */
    'termine-le-passage': () => ({ gain: 0, ends: true }),
  } satisfies PartDeTable<'lancers', typeof LANCERS>,
} satisfies FragmentDeTables;
