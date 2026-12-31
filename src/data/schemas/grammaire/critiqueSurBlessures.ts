/** Ce que les Blessures d'une attaque font au compte des Critiques d'une coque (`tables-de-coque.json`). EW 19 l.124 */
import { z } from 'zod';
import { nommerChamps } from './meta';

/** Le compte des Critiques d’une coque selon les Blessures de l’attaque. */
export const critiqueSurBlessuresSchema = nommerChamps(z.strictObject({
  seuil: z.number().int().positive().optional(),
  minimum: z.number().int().positive().optional(),
}).refine((v) => v.seuil !== undefined || v.minimum !== undefined, { message: 'Ni seuil ni minimum : le champ se retire.' }), {
  seuil: { label: 'Blessures qui causent un Critique', hint: 'D’une seule attaque, réductions faites ; vide : aucune' },
  minimum: { label: 'Blessures qu’un Critique inflige', hint: 'Sous ce nombre, le Critique n’a pas lieu ; vide : il a toujours lieu' },
});
