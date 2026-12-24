/**
 * Le PASSAGE que tient une règle (`regles.json › passage`) et que désigne un terrain (`terrains.json › passage`) : la plus
 * grande Taille qui s'y tient debout (`debout`), la plus grande qui y entre À Terre (`rampant`, absente : toutes), et ce
 * qu'y subit chaque occupant (`occupants`), sous la Condition jugée sur lui (`si`). Lu par `noyau/monde/passages.ts`.
 * LSS 38 l.13-27
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { sizeCategorySchema } from './valeurs';
import { conditionSurLaVue, executeesDe, passifsDe } from './mecanique';
import { structureDuDomaine } from './interne/domaine';

const occupantDePassageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  si: conditionSurLaVue('Occupant d’un passage').optional(),
  passive: passifsDe().optional(),
  maladresse: executeesDe().optional(),
}), {
  si: { label: 'Occupants visés', hint: 'Absente : tous' },
  passive: { label: 'Effets passifs', hint: 'Ce que subit l’occupant tant qu’il s’y tient' },
  maladresse: { label: 'Maladresse', hint: 'Ce que subit l’occupant sur une Maladresse, à la place du tableau des Oups' },
}), { raison: 'ce qu’un passage étroit fait à qui s’y tient', ticket: 7490 });

export const passageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  debout: sizeCategorySchema,
  rampant: sizeCategorySchema.optional(),
  occupants: z.array(occupantDePassageSchema).min(1),
}), {
  debout: { label: 'Debout jusqu’à la Taille', hint: 'Au-delà, on n’y tient qu’À Terre' },
  rampant: { label: 'À Terre jusqu’à la Taille', hint: 'Au-delà, on n’y entre pas ; absente : toutes les Tailles' },
  occupants: { label: 'Occupants' },
}), { raison: 'le passage étroit d’un lieu, que seule la règle qui le décrit compose', ticket: 7490 });
export type Passage = z.output<typeof passageSchema>;
