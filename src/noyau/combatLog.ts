/**
 * Événements de combat STRUCTURÉS — le journal ne porte JAMAIS de chaîne libre.
 *
 * Source unique de vérité pour le journal, le bandeau d'événements, et (à venir) le feedback
 * flottant et le cadrage caméra : `kind` (type d'événement) + `actorId`/`targetId` + `entree`
 * (`EntreeDuJournal`, rédigée par l'hôte). L'icône et l'importance se déduisent du `kind` (plus aucun devinage par mots-clés).
 */
import { conditionIdInText, conditionSeverity } from '../engine/conditions';
import { entreeDeDonnee, ligneDeTexte, type CampDuJet, type EntreeDuJournal } from '../engine/journal';
import type { ActionId } from '../data/index';
import type { PlayerText } from '../i18n/playerText';
import { CATEGORY_BY_SOURCE_KIND, type EffectSource } from '../engine/types';
import { fixedJetOpen } from './fixedDieMark';
// Alias LOCAL du `set` de Zustand : ce fichier déclare déjà un `Set<CombatEventKind>` (le Set global),
// que le nom importé masquerait.
import type { Get, Set as SetFn } from './flowTypes';

export type CombatEventKind =
  | 'charge' | 'attaque' | 'tir' | 'sort' | 'objet' | 'soin' | 'deplacement' | 'fuite'
  | 'defensive' | 'visee' | 'focalisation' | 'frenesie' | 'rechargement'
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

/** L'évènement du geste de l'entité `entite` que joue `acteur`, nommé `nom`, quand rien d'autre ne le dit au journal. */
export const evDuGesteDeLEntite = (kind: CombatEventKind, entite: EffectSource, acteur: { id: string; nom: PlayerText }): CombatEvent =>
  ({ ...ev(kind, entreeDeDonnee({ category: CATEGORY_BY_SOURCE_KIND[entite.kind], id: entite.id }, { nature: 'geste', nom: acteur.nom }), acteur.id), entite });

/** L'évènement du geste de l'action `action` que joue `acteur` (`evDuGesteDeLEntite`). */
export const evDuGeste = (kind: CombatEventKind, action: ActionId, acteur: { id: string; nom: PlayerText }): CombatEvent =>
  evDuGesteDeLEntite(kind, { kind: 'action', id: action }, acteur);

/** L'évènement `condition` de la ligne `text`, qui nomme l'État `etat`. */
export function evDEtat(etat: string, text: string, actorId?: string): CombatEvent {
  return { kind: 'etat', entree: ligneDeTexte(text), actorId, entite: { kind: 'etat', id: etat } };
}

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
 * Consommateurs : `cascade.ts` `commitStep`, `corruptionFlow.ts` `resolveRenounce`, et les deux
 * sorties de `noyau/combatFlow.ts` — `finishPlayerAction` (qui garde `markActed` / `action:null` au
 * site et passe le drain de `pendingLogQueue` en `extra`) et `castRefused`.
 *
 * PROVENANCE `deFixe` sur les DEUX branches : `ecrireAuJournal` la pose pour le journal, ce puits la
 * pose ici pour le `battle.log` — une conséquence de dé POSÉ garde sa provenance, combat ouvert ou
 * non. Le DRAIN de `pendingLogQueue` n'est PAS fait ici (il vit dans `noyau/combatEffects.ts`,
 * module lourd) : le site qui en a besoin le passe en `extra`, écrit après `lines` sous le genre de chaque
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
  const dits = fixedJetOpen(get()) ? evenements.map((e) => ({ ...e, entree: { ...e.entree, deFixe: true as const } })) : evenements;
  set({ battle: { ...b, log: [...b.log, ...dits] } });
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
function isImportantCondition(e: CombatEvent): boolean {
  const id = (e.entite?.kind === 'etat' ? e.entite.id : undefined) ?? (e.entree.sorte === 'fait' ? (e.entree.fait.genre === 'etat' ? e.entree.fait.id : undefined) : e.entree.sorte === 'ligne' ? conditionIdInText(e.entree.texte) : undefined);
  return id !== undefined && conditionSeverity(id) >= 50;
}

/** Un évènement est-il un « temps fort » (bandeau haut ET cadence) ? */
export function isImportantEvent(e: CombatEvent): boolean {
  if (IMPORTANT.has(e.kind)) return true;
  if (e.kind === 'etat') return isImportantCondition(e);
  return false;
}

/** Ton du DERNIER évènement important du journal (ou `'normal'` si aucun / journal vide) — SOURCE
 *  UNIQUE de cadence pour `combatDirector.beatHold` (le bandeau, lui, garde
 *  l'icône/la coloration par camp). */
export function lastEventTone(events: CombatEvent[]): CombatTone {
  for (let i = events.length - 1; i >= 0; i--) if (isImportantEvent(events[i])) return toneOf(events[i].kind);
  return 'normal';
}
