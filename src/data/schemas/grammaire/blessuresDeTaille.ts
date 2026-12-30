/**
 * LES BLESSURES DE BASE À CHAQUE TAILLE : la somme de termes, chacun `n` fois le Bonus d'une Caractéristique ou `n` seul, fois
 * un facteur, au moins un plancher. Lues par `blessuresDeTaille` (`engine/size.ts`). LDB 85 l.391-401 ; CRB 115 l.262-272
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { charKeySchema, sizeCategorySchema } from './valeurs/profil';

const terme = nommerChamps(z.strictObject({
  n: z.number().int().min(1),
  bonus: charKeySchema.optional(),
}), {
  n: { label: 'nombre' },
  bonus: { label: 'fois le Bonus de', hint: 'Vide : le nombre seul' },
});

const blessuresDUneTaille = nommerChamps(z.strictObject({
  termes: z.array(terme).min(1),
  facteur: z.number().int().min(1),
  plancher: z.number().int().min(1).optional(),
}), {
  termes: { label: 'termes', hint: 'Leur somme fait les Blessures avant le facteur', neuve: [{ n: 1 }] },
  facteur: { label: 'facteur' },
  plancher: { label: 'minimum', hint: 'Vide : aucun' },
});

export const blessuresDeTailleSchema = z.record(sizeCategorySchema, blessuresDUneTaille);
