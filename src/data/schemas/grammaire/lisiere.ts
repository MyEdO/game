/**
 * LES BANDES D'UNE LISIÈRE (MyEdO/game#6459) : de quelle profondeur à quelle profondeur hors de la zone jouable, quelle
 * part des cases porte un décor, et les décors de `props.json` tirés au poids. Structures du domaine
 * (`structureDuDomaine`) : `lisieres.json` seul les compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { structureDuDomaine } from './interne/domaine';
import { plageEntiereSchema } from './valeurs/plages';

const DE_LA_LISIERE = { raison: 'les bandes d’une lisière, que seul `lisieres.json` compose', ticket: 6459 } as const;

/** Un décor d'une bande : son entrée de `props.json` et sa part du tirage. */
export const decorDeLaBandeSchema = structureDuDomaine(nommerChamps(z.strictObject({ decor: ref('prop'), poids: z.number().nonnegative() }), {
  decor: { label: 'Décor' },
  poids: { label: 'Poids', hint: 'Sa part du tirage parmi les décors de la bande' },
}), DE_LA_LISIERE);

/** Une bande : ses profondeurs, en cases au-delà de la zone jouable, sa densité et ses décors. */
export const bandeDeLaLisiereSchema = structureDuDomaine(nommerChamps(z.strictObject({
  min: plageEntiereSchema.shape.min.positive(),
  max: plageEntiereSchema.shape.max.positive(),
  densite: z.number().min(0).max(1),
  decors: z.array(decorDeLaBandeSchema).min(1),
}), {
  min: { label: 'De la profondeur', hint: 'En cases au-delà de la zone jouable, 1 la plus proche' },
  max: { label: 'À la profondeur' },
  densite: { label: 'Densité', hint: 'La part des cases de la bande qui porte un décor' },
  decors: { label: 'Décors' },
}), DE_LA_LISIERE);
