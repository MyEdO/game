import type { z } from 'zod';
import { noyauEnum } from './meta';
import { defDe } from './descente';

/**
 * Options d'un champ ÉNUMÉRÉ — les valeurs de son noyau d'enum, `undefined` si le champ n'est pas
 * énuméré. COMPOSE le déroulé unique du dépôt (`noyauEnum`, `grammaire/meta.ts`), celui-là même dont la
 * lecture des libellés d'un enum nommé (`valeursDe`, #1694) tire son noyau.
 */
export function optionsEnum(noeud: z.ZodType): readonly string[] | undefined {
  const noyau = noyauEnum(noeud);
  return noyau ? Object.values(defDe(noyau)!.entries as Record<string, string>) : undefined;
}
