/** Un évènement d'une rencontre à l'ouverture d'un Round (`EncounterDef.auRound`, `defs-scenes/scene.ts`). MyEdO/game#5211 */
import { z } from 'zod';
import { sceneFlowSchema } from '../defs-scenes/effets';
import { structureDuDomaine } from './interne/domaine';
import { idDIconeSchema } from './valeurs/enums';
import { conditionSchema } from './mecanique/conditions';
import { nommerChamps } from './meta';

/** Ce qu'un évènement de Round dit à qui se bat : son nom, son icône et sa phrase. MyEdO/game#5215 */
export const annonceDEvenementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  label: z.string().min(1), icone: idDIconeSchema, texte: z.string().min(1),
}), { label: { label: 'nom' }, icone: { label: 'icône' }, texte: { label: 'phrase' } }), { raison: 'l’annonce d’un évènement de Round, que l’écran de la bataille montre', ticket: 5215 });
export type AnnonceDEvenement = z.output<typeof annonceDEvenementSchema>;

/** Le Flow joué à l'ouverture du Round `round`, sous sa condition `when`, et ce que l'écran en annonce. */
export const evenementDeRoundSchema = structureDuDomaine(nommerChamps(z.strictObject({
  round: z.number().int().min(1),
  when: conditionSchema.optional(),
  annonce: annonceDEvenementSchema.optional(),
  flow: sceneFlowSchema,
}), {
  round: { label: 'Round' },
  when: { label: 'condition' },
  annonce: { label: 'annonce' },
  flow: { label: 'enchaînement', transparent: true },
}), { raison: 'l’évènement de Round d’une rencontre, que seule la rencontre de la scène compose', ticket: 5211 });
