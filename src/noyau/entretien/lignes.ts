/** Les lignes du bilan de l'entretien, chacune portée par son acteur. */
import type { EntreeDuJournal } from '../../engine/journal';
import type { Get } from '../flowTypes';


export interface LigneDEntretien {
  entree: EntreeDuJournal;
  /** Le héros, la bête ou la compagnie qui la porte (`JeuDuNoyau.ecrireAuJournal`). */
  actorId?: string;
  /** Un vivre du repas du jour (`FoodUpkeepResult.vivres`). */
  repas?: true;
}

export function lignesDEntretien(entrees: readonly EntreeDuJournal[], actorId?: string): LigneDEntretien[] {
  return entrees.map((entree) => ({ entree, actorId }));
}

/** Écrit au journal les `lignes`, chacune portée par son acteur. */
export function ecrireLesLignes(get: Get, lignes: readonly LigneDEntretien[]): void {
  for (const { entree, actorId } of lignes) get().ecrireAuJournal(entree, actorId);
}
