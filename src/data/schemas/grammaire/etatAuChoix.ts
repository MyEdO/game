/**
 * L'ÉTAT QU'UN ACTE GAGNÉ LAISSE INFLIGER, un au choix (#7952, `actions.json › etatsAuChoix[]`). AA 84 l.34
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';

export const etatAuChoixSchema = nommerChamps(z.strictObject({
  etat: ref('etat'),
  objets: refs('trapping', { min: 1 }).optional(),
}), {
  etat: { label: 'État infligé' },
  objets: { label: 'Objets qui le permettent', hint: 'Il en faut un, porté ; aucun nommé, l’État s’offre toujours' },
});
