/** Ce que le courant d'une rivière et la surcharge changent à la vitesse d'un bateau, en pour cent. LDB 51 l.197 ; CRB 032 l.69 ; CRB 076 l.175 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { maisonSchema } from './valeurs/source';

const surchargeDuCourantSchema = nommerChamps(z.strictObject({
  parPalier: z.number().positive(),
  plafond: z.number().positive().max(50),
}), {
  parPalier: { label: 'Par palier' },
  plafond: { label: 'Au plus' },
});

export const courantSchema = nommerChamps(z.strictObject({
  aval: z.number().positive(),
  amont: z.number().positive().max(100),
  surcharge: surchargeDuCourantSchema.optional(),
  maison: maisonSchema,
}), {
  aval: { label: 'Vers l’aval', hint: 'La vitesse gagnée, en pour cent' },
  amont: { label: 'Vers l’amont', hint: 'La vitesse perdue, en pour cent' },
  surcharge: { label: 'Surcharge', hint: 'La vitesse perdue par palier de surcharge de la cale, en pour cent' },
  maison: { label: 'Valeur maison' },
});
