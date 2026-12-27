/**
 * La MARQUE d'une entité qui dure sur son porteur (#3834, #5876) : ce qu'un État, une Psychologie ou la posture d'une
 * action montre au-dessus de lui tant qu'il la porte — sa teinte, son visuel, son son en boucle, et s'il le couche. Un
 * fragment que chaque dataset d'entité durable compose (`champsDeMarque`), que la projection lit
 * (`src/noyau/marquesDesEtats.ts`).
 */
import { z } from 'zod';
import { couleurHexSchema } from './valeurs/apparence';
import { enumNomme } from './valeurs/enums';
import { ref } from './ref';

/** Les visuels de lumière (`res://effets/flammes/`), le foyer d'une source ponctuelle (`lightTones.json › visuel`). */
export const VISUELS_DE_LUMIERE = {
  feu: 'Feu et fumée',
  flammeche: 'Flammèche',
  lueur: 'Lueur',
} as const;
export const visuelDeLumiereSchema = enumNomme(VISUELS_DE_LUMIERE);
export type VisuelDeLumiere = z.infer<typeof visuelDeLumiereSchema>;

/** Les visuels d'une marque (#5808) : un visuel de lumière (`res://effets/flammes/`) ou une marque de figure
 *  (`res://effets/marques/`). */
export const visuelDeMarqueSchema = enumNomme({
  ...VISUELS_DE_LUMIERE,
  etoiles: 'Étoiles',
  sommeil: 'Sommeil',
  effroi: 'Effroi',
  sursaut: 'Sursaut',
  voile: 'Voile',
  bourdonnement: 'Bourdonnement',
  liens: 'Liens',
  'souffle-court': 'Souffle court',
  saignement: 'Saignement',
  bulles: 'Bulles',
  rage: 'Rage',
  mire: 'Mire',
  garde: 'Garde',
  concentration: 'Concentration',
});
export type VisuelDeMarque = z.infer<typeof visuelDeMarqueSchema>;

/** Les champs de la marque d'une entité qui dure : sa teinte, son visuel, son son en boucle, et s'il couche son porteur. */
export const champsDeMarque = {
  couche: z.boolean().optional(),
  marqueCouleur: couleurHexSchema,
  marqueVisuel: visuelDeMarqueSchema.optional(),
  marqueSon: ref('son').optional(),
};

/** Les champs de la marque d'une entité dont seules certaines entrées durent (une action et sa posture) : sa teinte
 *  y est facultative, et absente laisse la teinte de repli de la projection. */
export const champsDeMarqueFacultative = { ...champsDeMarque, marqueCouleur: couleurHexSchema.optional() };

/** Les libellés des champs d'une marque (`champsDeMarque`). */
export const META_DE_LA_MARQUE = {
  couche: { label: 'Figure couchée', hint: 'Le porteur se dessine couché tant qu’il la porte' },
  marqueCouleur: { label: 'Teinte de la marque', hint: 'Teinte `#rrggbb` de son nom au-dessus de son porteur et de son visuel' },
  marqueVisuel: { label: 'Visuel de la marque', hint: 'Ce qui entoure le porteur tant qu’il la porte ; aucun : son nom seul' },
  marqueSon: { label: 'Son de la marque', hint: 'Joué en boucle sur le porteur tant qu’il la porte' },
} as const;
