import { pointDuPlanSchema } from '../data/schemas/grammaire/valeurs/plan';
import { ajoutDEmpriseSchema, drapSchema } from '../data/schemas/grammaire/bati';

/** Les nœuds du schéma de scène à paire de coordonnées qui ne sont pas des cases de la grille, chacun avec sa raison. */
export const HORS_GRILLE: ReadonlyMap<unknown, string> = new Map<unknown, string>([
  [pointDuPlanSchema, 'calage d’un décor dans sa case, de -1 à +1'],
  [drapSchema, 'bannière d’une face des champs, en mètres au repère du mur'],
  ...ajoutDEmpriseSchema.options.filter(({ shape }) => 'x' in shape && 'y' in shape).map((o) => [o, 'ajout d’une emprise, en mètres au repère de son côté'] as const),
]);
