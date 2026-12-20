/**
 * Événements de combat STRUCTURÉS — le journal ne porte JAMAIS de chaîne libre.
 *
 * Source unique de vérité pour le journal, le bandeau d'événements, et (à venir) le feedback
 * flottant et le cadrage caméra : `kind` (type d'événement) + `actorId`/`targetId` + `entree`
 * (`EntreeDuJournal`, rédigée par l'hôte). L'icône et l'importance se déduisent du `kind`, jamais de mots-clés.
 */
import { conditionIdInText, conditionSeverity } from '../engine/conditions';
import { entreeDeGeste, type CampDuJet, type Designe, type EntreeDuJournal, type GesteJoue } from '../engine/journal';
import type { ActionId } from '../data/index';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { EffectSource } from '../engine/types';
import { fixedJetOpen } from './fixedDieMark';
import type { Jeu } from './etat';
// Alias LOCAL du `set` de Zustand : ce fichier déclare déjà un `Set<CombatEventKind>` (le Set global),
// que le nom importé masquerait.
import type { Get, Set as SetFn } from './flowTypes';

export type CombatEventKind =
  | 'charge' | 'attaque' | 'tir' | 'sort' | 'objet' | 'soin' | 'deplacement' | 'fuite'
  | 'defensive' | 'visee' | 'focalisation' | 'frenesie'
  | 'parade' | 'esquive' | 'degats' | 'critique'
  | 'etat' | 'peur' | 'mort' | 'round' | 'detail' | 'information';

export interface CombatEvent {
  kind: CombatEventKind;
  entree: EntreeDuJournal;
  actorId?: string;
  targetId?: string;
  /** L'entité que nomme l'évènement d'une ligne sans fait : l'État d'un évènement `etat` (#1330), l'action d'un geste. */
  entite?: EffectSource;
}

/** Télégraphe d'intention d'un combattant IA (réticule + ligne sur la carte) : qui vise qui, et de
 *  quelle manière. `kind` choisit le trait (mêlée/charge = ligne PLEINE ; tir/sort = POINTILLÉE) ET
 *  narre la bannière (« charge / attaque / vise / lance un sort »). Une seule source pour les deux. */
export type ActorAimKind = 'melee' | 'charge' | 'tir' | 'incantation';
export interface ActorAim {
  fromId: string;
  toId: string;
  kind: ActorAimKind;
}

/** Construit un événement d'une entrée du journal. */
export function ev(kind: CombatEventKind, entree: EntreeDuJournal, actorId?: string, targetId?: string): CombatEvent {
  return { kind, entree, actorId, targetId };
}

/** L'entité de l'action `action` (`actions.json`). */
export const entiteDAction = (action: ActionId | undefined): EffectSource | undefined => (action === undefined ? undefined : { kind: 'action', id: action });

/** L'évènement du geste de l'action `action` (`actions.json`) que joue `actorId`, dit par `entree`. */
export function evDAction(kind: CombatEventKind, action: ActionId, entree: EntreeDuJournal, actorId: string, targetId?: string): CombatEvent {
  return { kind, entree, actorId, targetId, entite: entiteDAction(action) };
}

/** L'évènement du geste `geste` que joue `acteur` : sa cible, et l'entité qui le nomme, `entite` à défaut de celle d'un
 *  geste `joue`. */
export const evDuGeste = (kind: CombatEventKind, acteur: Designe, geste: GesteJoue, entite?: EffectSource): CombatEvent =>
  ({ kind, entree: entreeDeGeste(acteur, geste), actorId: acteur.id, targetId: 'cible' in geste ? geste.cible?.id : undefined,
    entite: entite ?? (geste.verbe === 'joue' ? geste.entite : undefined) });

/** L'entité que nomme la ligne `e` : celle de son évènement, à défaut celle de son entrée, la source d'un fait ou la
 *  précision du sujet d'un jet, ou du défenseur d'une opposition. */
export function entiteDeLaLigne(e: CombatEvent): EffectSource | undefined {
  if (e.entite) return e.entite;
  const x = e.entree;
  const source = x.sorte === 'fait' ? x.source : x.sorte === 'jet' ? precisionDe(x.camp.sujet) : x.sorte === 'opposition' ? precisionDe(x.defenseur.sujet) : undefined;
  return source?.entite;
}

const precisionDe = (s: CampDuJet['sujet']) => ('teste' in s ? s.precision : undefined);

/** L'auteur des lignes, et l'entité du geste qu'elles disent : un geste a toujours son auteur. */
export type AuteurDuGeste = { actorId?: string; entite?: undefined } | { actorId: string; entite?: EffectSource };

/**
 * Enveloppe une liste d'entrées du journal en événements.
 * Une entrée rattachée à la précédente (`rattache`) devient un `detail` ; les autres prennent `mainKind`. La première
 * nomme `entite`, l'entité du geste que les lignes disent, quand elle est posée : un geste a toujours son auteur.
 */
export function evLines(lines: EntreeDuJournal[], mainKind: CombatEventKind, actorId?: string, targetId?: string): CombatEvent[];
export function evLines(lines: EntreeDuJournal[], mainKind: CombatEventKind, actorId: string, targetId: string | undefined, entite: EffectSource | undefined): CombatEvent[];
export function evLines(
  lines: EntreeDuJournal[],
  mainKind: CombatEventKind,
  actorId?: string,
  targetId?: string,
  entite?: EffectSource,
): CombatEvent[] {
  return lines.map((entree, i) => ({ kind: entree.rattache ? 'detail' : mainKind, entree, actorId, targetId, ...(entite && i === 0 ? { entite } : {}) }));
}

/**
 * ROUTAGE UNIQUE d'une conséquence écrite : EN COMBAT elle va au `battle.log` — la surface que le
 * joueur regarde (panneau « Journal de combat » + toast) —, HORS combat au `journal` d'exploration.
 *
 * Pourquoi ici et une seule fois : une ligne jouée pendant un combat qui n'atterrit que dans
 * `state.journal` « finit en rien » (le journal d'exploration n'est pas ouvrable en combat).
 *
 * Consommateurs : tout site qui verse au journal sans réutiliser une `battle` capturée ni en écrire un autre champ dans
 * le même `set` ; les deux autres formes sont à `prolonger`.
 *
 * PROVENANCE `deFixe` sur les DEUX branches : `ecrireAuJournal` la pose pour le journal, `prolonger` pour le
 * `battle.log` — une conséquence de dé POSÉ garde sa provenance, combat ouvert ou non. Le DRAIN de
 * `pendingLogQueue` n'est PAS fait ici (il vit dans `noyau/combatEffects.ts`, module lourd) : le site qui en a besoin le passe en `extra`, écrit après `lines` sous le genre de chaque
 * évènement, ou en texte au journal d'exploration.
 */
export function journaliser(
  get: Get,
  set: SetFn,
  lines: EntreeDuJournal[],
  kind: CombatEventKind = 'information',
  opts?: { targetId?: string; extra?: CombatEvent[] } & AuteurDuGeste,
): void {
  const lignes = opts?.entite ? evLines(lines, kind, opts.actorId, opts.targetId, opts.entite) : evLines(lines, kind, opts?.actorId, opts?.targetId);
  const evenements = [...lignes, ...(opts?.extra ?? [])];
  if (!evenements.length) return;
  const b = get().battle;
  if (!b) {
    get().ecrireAuJournal(evenements.map((e) => e.entree));
    return;
  }
  set({ battle: { ...b, log: prolonger(get(), b.log, evenements) } });
}

declare const verse: unique symbol;

/**
 * Le `battle.log` : un journal versé par `prolonger`, seul producteur, ou le journal vide d'un combat qui s'ouvre. En
 * lecture seule et marqué : ni `push`, ni `[...log, e]`, ni `concat`/`slice` ne produisent un journal. Sur l'union,
 * `includes`, `indexOf`, `lastIndexOf` et `concat` ne compilent pas ; `Object.assign(b, { log })` reste un trou connu.
 */
export type JournalDeCombat = readonly [] | (readonly CombatEvent[] & { readonly [verse]: true });

/**
 * Le journal `log` prolongé des `evenements`, marqués `deFixe` sous un jet saisi (`fixedJetOpen`) : la seule écriture du
 * `battle.log`. Trois formes : `journaliser` ; `log: prolonger(get(), b.log, …)` dans un `set` qui écrit d'autres champs
 * de `battle` (`drainPendingLog`) ; `vivante.log = prolonger(get(), vivante.log, …)` sur la bataille du store au moment
 * de l'écriture (`get().battle`), qu'un appelant publie ensuite. Sans évènement, le journal est rendu tel quel.
 */
export function prolonger(jeu: Jeu, log: JournalDeCombat, evenements: readonly CombatEvent[]): JournalDeCombat {
  if (!evenements.length) return log;
  const dits = fixedJetOpen(jeu) ? evenements.map((e) => ({ ...e, entree: { ...e.entree, deFixe: true as const } })) : evenements;
  // eslint-disable-next-line murs/marques -- #7071 : l'unique cast de la marque — verser au journal EST le corps de métier de `prolonger` (cf. JSDoc de `JournalDeCombat`).
  return [...log, ...dits] as readonly CombatEvent[] as JournalDeCombat;
}

/**
 * Intensité d'un évènement → CADENCE (le Réalisateur `noyau/combatDirector` allonge les temps forts)
 * ET emphase visuelle de la bannière. `grave` = un critique / une mise à
 * mort ; `strong` = une Peur. (#161 : vit ici parce que la cadence du combat en a
 * besoin, ce n'est pas QUE de l'affichage ; le rendu la reprend pour sa propre emphase, sens normal.)
 */
export type CombatTone = 'normal' | 'strong' | 'grave';

const KIND_TONE: Partial<Record<CombatEventKind, CombatTone>> = { critique: 'grave', mort: 'grave', peur: 'strong' };
export function toneOf(k: CombatEventKind): CombatTone {
  return KIND_TONE[k] ?? 'normal';
}

/** Types d'événements « temps forts » (bandeau haut ET cadence) — le reste (dégâts bruts, mouvement…)
 *  reste au journal sans ralentir/marquer le rythme. */
const IMPORTANT: Set<CombatEventKind> = new Set([
  'charge', 'attaque', 'tir', 'sort', 'objet', 'soin', 'fuite',
  'defensive', 'visee', 'focalisation', 'frenesie', 'critique', 'peur', 'mort', 'round',
]);

/** Un évènement `condition` est important s'il nomme un État INCAPACITANT (Sonné, À terre…
 *  — sévérité ≥ 50, `conditionSeverity`). L'État est son `entite` ; un évènement d'un site encore sans id le
 *  retrouve dans son texte (`conditionIdInText`, scan partagé avec la bannière, stock de
 *  `condition-event-counter.test.ts`, #1330). */
function isImportantCondition(e: CombatEvent, cat: Catalogue): boolean {
  const id = (e.entite?.kind === 'etat' ? e.entite.id : undefined) ?? (e.entree.sorte === 'fait' ? (e.entree.fait.genre === 'etat' ? e.entree.fait.id : undefined) : e.entree.sorte === 'ligne' ? conditionIdInText(e.entree.texte, cat) : undefined);
  return id !== undefined && conditionSeverity(id, cat) >= 50;
}

/** Un évènement est-il un « temps fort » (bandeau haut ET cadence) ? */
export function isImportantEvent(e: CombatEvent, cat: Catalogue): boolean {
  if (IMPORTANT.has(e.kind)) return true;
  if (e.kind === 'etat') return isImportantCondition(e, cat);
  return false;
}

/** Ton du DERNIER évènement important du journal (ou `'normal'` si aucun / journal vide) — SOURCE
 *  UNIQUE de cadence pour `combatDirector.beatHold` (le bandeau, lui, garde
 *  l'icône/la coloration par camp). */
export function lastEventTone(events: readonly CombatEvent[], cat: Catalogue): CombatTone {
  for (let i = events.length - 1; i >= 0; i--) if (isImportantEvent(events[i], cat)) return toneOf(events[i].kind);
  return 'normal';
}
