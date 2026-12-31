import { z } from 'zod';
import { nommerChamps } from './meta';
import { idDe, ref } from './ref';
import { formulaSchema, formuleSansTirageSchema } from './valeurs/formules';
import { formuleParDRSchema } from './mecanique/valeursDOp';

/** D'où tombe la cible. `appui` : du haut de ce qui la porte jusqu'à la surface d'en dessous. MDG 70 l.33 ; LRCC 23 l.197 ; AA 77 l.33 */
export const hauteurDeChuteSchema = z.union([
  nommerChamps(z.strictObject({ table: ref(idDe('fallHeightTable', undefined, { nue: true })) }), { table: { label: "table" } }),
  nommerChamps(z.strictObject({ metres: formulaSchema, /** VDM 27 l.88 */ parDR: formuleParDRSchema.optional(), max: formuleSansTirageSchema.optional() }), { metres: { label: "mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, parDR: { label: 'mètres par DR' }, max: { label: 'au plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }),
  nommerChamps(z.strictObject({ appui: z.literal(true) }), { appui: { label: "de ce qui porte la cible" } }),
]);
