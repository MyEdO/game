/**
 * LA FENÊTRE DE LA CORRUPTION EN DONNÉES — ce qui expose, et les Points que coûte chaque issue du Test d'Exposition en
 * attente. Lecteur PUR. LDB 19 l.29-58
 */
import type { Jeu } from './etat';
import { issuesDExposition, type IssueDExposition } from '../engine/corruption';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

/** L'exposition en attente, son dé à jeter : `null` au seuil, le dé tombé ou sans Corruption en attente. */
export function fenetreDeCorruption(s: Jeu & Partial<CatalogueDeLaPartie>): { origine: string | null; issues: IssueDExposition[] } | null {
  const pc = s.pendingCorruption;
  if (!pc?.level || pc.kind === 'seuil' || pc.roll != null) return null;
  return { origine: pc.origine ?? null, issues: issuesDExposition(pc.level, catalogueDu(s), pc.surEchec) };
}
