/** Les coups que l'IA met en balance, leur rang et leur trace. */
import { Pt } from '../path';
import type { EnemyAction, CastableSpell } from './contrat';

// === TRACE DE DÉCISION IA (DEV uniquement, GATÉE) ============================================
// Diagnostic dev : capture le CLASSEMENT des candidats (l'« intention ») du DERNIER appel à
// `chooseEnemyAction`. GATÉE par `AI_TRACE` (off par défaut) → quand off, `_lastRanking` n'est JAMAIS
// écrit ⇒ l'IA pure reste pure (zéro effet en prod ET dans les tests). Activée par les devtools (DEV).
let AI_TRACE = false;
/** @internal */
export function setAiTrace(on: boolean) { AI_TRACE = on; }
export interface AiCandTrace { kind: keyof typeof TIER; action: EnemyAction; targetId?: string; utility: number; }
let _lastRanking: AiCandTrace[] = [];
/** TRACE (DEV gated) : le classement des candidats par utilité décroissante = l'« intention » du tour ; vide pour une action forcée. */
export const tracerLeClassement = (candidats: readonly Candidate[]): void => {
  if (AI_TRACE) _lastRanking = [...candidats].sort((a, b) => b.utility - a.utility).map((c) => ({ kind: c.kind, action: c.action, targetId: c.targetId || undefined, utility: Math.round(c.utility * 100) / 100 }));
};
/** Récupère ET vide le classement du dernier choix (consommateur UNIQUE = `runEnemyAI`). */
export function consumeAiRanking(): AiCandTrace[] { const r = _lastRanking; _lastRanking = []; return r; }
/** Un placement utile d'un sort : l'action qui l'y lance, ce qu'il vaut s'il aboutit (Blessures-équivalent), sa chance d'aboutir
 *  sous une fiabilité, et l'utilité d'une valeur attendue, à l'échelle du coup. */
export interface Placement extends Pick<Candidate, 'targetId' | 'coord' | 'appui'> {
  action: Extract<EnemyAction, { kind: 'incantation' | 'incantationDeZone' }>;
  abouti: number;
  chance: (fiabilite: CastableSpell['landProb']) => number;
  utilite: (valeur: number) => number;
}
/**
 * Un CANDIDAT d'action discrétionnaire (Lot 3 — moteur Utility à score pondéré).
 * `kind` = type d'action (sert au BIAIS de palier dans le départage : à utilité égale, on garde l'ordre
 * castArea < focus < cast < reload < shoot < melee < move — la cascade historique comme tie-break stable,
 * PAS comme priorité absolue : une utilité supérieure renverse le palier). `utility` = somme
 * pondérée des heuristiques (plus HAUT = mieux). `targetId`/`coord` = départage déterministe final.
 */
export interface Candidate {
  action: EnemyAction;
  kind: keyof typeof TIER;
  /** Utilité pondérée (Lot 3) — somme des heuristiques. Plus HAUT = meilleur. */
  utility: number;
  /** id de la cible visée (départage, stable) — vide si l'action n'en a pas. */
  targetId: string;
  /** coordonnées de destination/centre (départage) — null si l'action n'en a pas. */
  coord: Pt | null;
  /** Le Mouvement qu'un pas d'approche dépense (départage) : à route restante égale, le plus court. */
  mouvement?: number;
  /** Sur les siens : la part de `menaceEnJeu` que l'utilité attend encore. */
  appui?: number;
}
// Paliers d'action (cascade historique, du plus prioritaire au moins). Au Lot 3 ils ne servent plus de
// PRIORITÉ absolue (l'utilité prime) mais de BIAIS de départage stable à utilité égale (parité golden).
const TIER = {
  incantationDeZone: 0, // LDB 47 l.28
  focalisation: 1, // Focalisation d'un sort infaisable d'un jet (LDB 46)
  prier: 1, // tenir la prière commencée (LDB 43 l.97)
  manoeuvreSurSoi: 2, // capacité SUR SOI (forme de combat lycanthrope) — self-buff, prioritaire comme une incantation
  gesteOffert: 2, // geste qu'un effet offre
  attaqueDeZone: 2, // attaque immédiate autour de soi ou sur son trajet
  incantation: 2, // sort offensif mono-cible
  rechargement: 3, // recharge d'une arme à Recharge
  tir: 4, // tir à distance
  melee: 5, // attaque de mêlée
  deplacement: 6, // approche / repositionnement
  survol: 6,
  poussee: 6,
  servirLePoste: 7, // servir une pièce de siège (préparation) — faute de mieux
  ramassage: 8, // ramasser l'objet du but
  tenir: 9, // garder la case du but, sans autre geste
} as const;
/** Jusqu'à combien de cases d'un adversaire l'IA cherche où finir son survol. */
export const CASES_AU_DELA_DU_SURVOL = 3;
/** Les candidats qu’une Action dépensée ne ferme pas : le Mouvement (LDB 13 l.14), servir une pièce (LDB 13 l.106), un geste
 *  offert, dont l’offre a déjà jugé le coût, et la prière commencée (LDB 43 l.97). */
export const SANS_L_ACTION: ReadonlySet<keyof typeof TIER> = new Set(['deplacement', 'survol', 'servirLePoste', 'gesteOffert', 'tenir', 'prier']);
/** Les candidats qui prennent le Mouvement du tour. LDB 13 l.14 */
export const DU_MOUVEMENT: ReadonlySet<keyof typeof TIER> = new Set(['deplacement', 'poussee']);
/** Les candidats qui quittent la case courante. */
export const QUITTENT_LA_CASE: ReadonlySet<keyof typeof TIER> = new Set(['deplacement', 'survol', 'poussee']);
/**
 * argmax déterministe (Lot 3) : meilleur candidat par UTILITÉ décroissante. Tie-break STABLE à utilité
 * égale (départage lexicographique) : palier d'action (cascade historique) ↑, puis id de cible ↑, puis
 * Mouvement dépensé ↑, puis coordonnées (x,y) ↑, puis index d'énumération (ultime garde-fou). Les égalités d'utilité sont gérées
 * proprement par cette chaîne — déterministe, sans dé.
 */
export function argmax(cands: Candidate[]): Candidate | null {
  let best: Candidate | null = null;
  let bi = -1;
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (best == null) { best = c; bi = i; continue; }
    // Comparaison : utilité DÉCROISSANTE d'abord ; à égalité (à epsilon près), tie-break lexicographique.
    const du = c.utility - best.utility;
    let better: boolean;
    if (Math.abs(du) > 1e-9) better = du > 0;
    else if (TIER[c.kind] !== TIER[best.kind]) better = TIER[c.kind] < TIER[best.kind];
    else if (c.targetId !== best.targetId) better = c.targetId < best.targetId;
    else if (Math.abs((c.mouvement ?? 0) - (best.mouvement ?? 0)) > 1e-9) better = (c.mouvement ?? 0) < (best.mouvement ?? 0);
    else if ((c.coord?.x ?? 0) !== (best.coord?.x ?? 0)) better = (c.coord?.x ?? 0) < (best.coord?.x ?? 0);
    else if ((c.coord?.y ?? 0) !== (best.coord?.y ?? 0)) better = (c.coord?.y ?? 0) < (best.coord?.y ?? 0);
    else better = i < bi; // parfaitement égaux → ordre d'énumération (ne survient pas en pratique)
    if (better) { best = c; bi = i; }
  }
  return best;
}
