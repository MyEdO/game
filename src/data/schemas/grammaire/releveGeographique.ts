/**
 * LE RELEVÉ GÉOGRAPHIQUE d'un lieu : la ligne que lui donne l'index géographique d'un livre. LSS 15 l.67-144 ;
 * Salzenmund 57 l.5-81
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { enumNomme } from './valeurs/enums';
import { sourceRefSchema } from './valeurs/source';
import { richesseDuLieuSchema } from '../defs-scenes/worldmap';

/** Des hommes d'armes en nombre, et leur qualité. MSRC 40 l.267-272 ; LSS 15 l.140-144 */
export const troupeSchema = nommerChamps(z.strictObject({
  effectif: z.number().int().positive(),
  qualite: enumNomme({ a: 'soldats entraînés et équipés', b: 'troupes moyennes', c: 'troupes mal entraînées' }),
}), { effectif: { label: 'effectif' }, qualite: { label: 'qualité' } });

const productionSchema = nommerChamps(z.strictObject({
  cargo: ref('cargo', undefined, 'terre'),
  nature: z.string().min(1).optional(),
}), { cargo: { label: 'cargaison' }, nature: { label: 'nature', texte: { regime: 'designation' } } });

export const releveSchema = nommerChamps(z.strictObject({
  dirigeant: z.string().min(1),
  population: z.number().int().nonnegative().optional(),
  richesse: richesseDuLieuSchema.optional(),
  production: z.array(productionSchema).min(1).optional(),
  garnison: troupeSchema.optional(),
  milice: z.array(troupeSchema).min(1).optional(),
  note: z.string().min(1).optional(),
  source: sourceRefSchema,
}), {
  dirigeant: { label: 'dirigeant', texte: { regime: 'designation' } },
  population: { label: 'population' },
  richesse: { label: 'richesse' },
  production: { label: 'production' },
  garnison: { label: 'garnison' },
  milice: { label: 'milice' },
  note: { label: 'note', texte: { regime: 'designation' } },
  source: { label: 'source' },
});
