/**
 * CE QUE LE JOUEUR FAIT SUR UNE ÉTAPE de la cascade, lu de ses seuls champs. Module feuille.
 */
import type { CascadeStep } from './pendings/cascade';

/** Type d'INTERACTION d'une étape, inféré de ses champs (zéro migration des étapes-jet existantes) :
 *  un Test (`target`, l'attaque déclarée `meta.coup` ou l'incantation `meta.incantation`), un TIRAGE SUR TABLE non résolu (`table` sans `result`, #942 L2), un DÉ NU non
 *  résolu (`de` sans `result`, #1508 — même dé, même pose, lecture nue), un batch multi
 *  (`participants` — seam de jet #275 Décision 4 cran 1, UNE rangée par contributeur), une SAISIE
 *  NUMÉRIQUE bornée (`quantity`, #1279 Sf), un choix du joueur (`options`), ou un pur affichage
 *  (aucun des six). */
export function stepInteraction(step: CascadeStep): 'jet' | 'table' | 'de' | 'batch' | 'quantite' | 'choix' | 'affichage' {
  if (step.target != null || step.meta?.coup || step.meta?.incantation) return 'jet';
  if (step.table != null && step.table.result == null) return 'table';
  if (step.de != null && step.de.result == null) return 'de';
  if (step.participants != null) return 'batch';
  if (step.quantity != null) return 'quantite';
  if (step.options != null) return 'choix';
  return 'affichage';
}
