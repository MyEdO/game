import type { EnemyAction } from '../monde/ai/contrat';
import type { AiCandTrace } from '../monde/ai/candidats';

// === TRACE DE DÉCISION IA (DEV uniquement) ==================================================
// Buffer en anneau des derniers tours pilotés par l'IA : action CHOISIE + classement des candidats
// (l'« intention », via `consumeAiRanking`). Rempli au SEUL site d'enregistrement de `runEnemyAI`
// (jamais pollué par les appels secondaires aiApproachPlan / peek de Frénésie). Lu par les devtools
// (`__wfrp.aiLog`). N'a de contenu que si le flag `AI_TRACE` (ai.ts) est ON — sinon `top` reste vide.
/** Une décision du tour : `redecision`, une re-décision du tour déjà ouvert (`redeciderLeTour`). */
export interface AiTurnRec { round: number; id: string; label: string; action: string; top: AiCandTrace[]; redecision?: true }
export const AI_TURN_LOG: AiTurnRec[] = [];
/** @internal */
export function aiTurnLog(): AiTurnRec[] { return AI_TURN_LOG; }
/** @internal */
export function clearAiTurnLog() { AI_TURN_LOG.length = 0; }
/** Résumé COURT d'une action IA pour la trace (un coup d'œil = quoi/qui/où). */
export function describeAiAction(a: EnemyAction): string {
  switch (a.kind) {
    case 'incantation': return `incantation ${a.spell}→${a.targetId}`;
    case 'incantationDeZone': return `incantationDeZone ${a.spell}@${a.center.x},${a.center.y}`;
    case 'focalisation': return `focalisation ${a.spell}`;
    case 'tir': return `tir ${a.targetId}${a.deuxArmes ? ' des deux armes' : ''}`;
    case 'melee': return `melee ${a.targetId}${a.deuxArmes ? ' des deux armes' : ''}`;
    case 'poussee': return `poussee→${a.targetId}@${a.to.x},${a.to.y}`;
    case 'deplacement': return `deplacement→${a.thenTargetId}@${a.to.x},${a.to.y}`;
    case 'franchir': return `franchir→${a.thenTargetId}@${a.vers.x},${a.vers.y}`;
    case 'saut': return `saut→${a.thenTargetId}@${a.arrivee.x},${a.arrivee.y}`;
    case 'ouvrirLaPorte': return `ouvrirLaPorte ${a.porte}→${a.thenTargetId}`;
    case 'rechargement': return 'rechargement';
    case 'prier': return 'prier';
    case 'ramassage': return `ramassage ${a.entityId}`;
    case 'eteindreLaCoque': return 'eteindreLaCoque';
    case 'depenseDeRessource': return `depenseDeRessource ${a.resource}→${a.id}`;
    case 'empoignade': return `empoignade ${a.resolution}→${a.targetId}`;
    case 'servirLePoste': return `servirLePoste ${a.posteUid}`;
    case 'manoeuvreSurSoi': return `manoeuvreSurSoi ${a.maneuverId}`;
    case 'gesteOffert': return `gesteOffert ${a.gesteId}${a.cibleId ? `→${a.cibleId}` : ''}`;
    case 'defensive': return 'defensive';
    case 'attaqueDeZone': return `attaqueDeZone ${a.attaqueId}`;
    case 'survol': return `survol@${a.to.x},${a.to.y}`;
    case 'sortieDuCombat': return 'sortieDuCombat';
    case 'fin': return 'fin';
  }
}
