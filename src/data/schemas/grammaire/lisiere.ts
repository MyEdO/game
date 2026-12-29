/**
 * LES BANDES D'UNE LISIÈRE (MyEdO/game#6459) : de quelle profondeur à quelle profondeur hors de la zone jouable, quelle
 * part des cases porte un décor, et les décors de `props.json` tirés au poids.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { bornesDuDomaine, plageSchema } from './valeurs/plages';

/** Un décor d'une bande : son entrée de `props.json` et sa part du tirage. */
export const decorDeLaBandeSchema = nommerChamps(z.strictObject({ decor: ref('prop'), poids: z.number().nonnegative() }), {
  decor: { label: 'Décor' },
  poids: { label: 'Poids', hint: 'Sa part du tirage parmi les décors de la bande' },
});

/** Une bande : ses profondeurs, en cases au-delà de la zone jouable, sa densité et ses décors. */
export const bandeDeLaLisiereSchema = nommerChamps(z.strictObject({
  ...plageSchema.shape,
  densite: z.number().min(0).max(1),
  decors: z.array(decorDeLaBandeSchema).min(1),
}).superRefine(bornesDuDomaine({ entier: true, min: 1 })), {
  min: { label: 'De la profondeur', hint: 'En cases au-delà de la zone jouable, 1 la plus proche', neuve: 1 },
  max: { label: 'À la profondeur', neuve: 1 },
  densite: { label: 'Densité', hint: 'La part des cases de la bande qui porte un décor' },
  decors: { label: 'Décors' },
});
