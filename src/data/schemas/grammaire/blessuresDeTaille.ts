/**
 * LES BLESSURES DE BASE À CHAQUE TAILLE : la somme de termes, chacun `n` fois le Bonus d'une Caractéristique ou `n` seul, fois
 * un facteur, au moins un plancher. Lues par `blessuresDeTaille` (`engine/size.ts`). LDB 85 l.391-401 ; CRB 115 l.262-272
 *
 * Structures du domaine (`structureDuDomaine`) : le barème des Tailles (`sizes.json`) seul les compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { charKeySchema, sizeCategorySchema } from './valeurs/profil';
import { structureDuDomaine } from './interne/domaine';

const DU_BAREME_DES_TAILLES = { raison: 'les Blessures de Taille, que seul le barème des Tailles compose', ticket: 7378 } as const;

const terme = structureDuDomaine(nommerChamps(z.strictObject({
  n: z.number().int().min(1),
  bonus: charKeySchema.optional(),
}), {
  n: { label: 'nombre' },
  bonus: { label: 'fois le Bonus de', hint: 'Vide : le nombre seul' },
}), DU_BAREME_DES_TAILLES);

const blessuresDUneTaille = structureDuDomaine(nommerChamps(z.strictObject({
  termes: z.array(terme).min(1),
  facteur: z.number().int().min(1),
  plancher: z.number().int().min(1).optional(),
}), {
  termes: { label: 'termes', hint: 'Leur somme fait les Blessures avant le facteur', neuve: [{ n: 1 }] },
  facteur: { label: 'facteur' },
  plancher: { label: 'minimum', hint: 'Vide : aucun' },
}), DU_BAREME_DES_TAILLES);

export const blessuresDeTailleSchema = z.record(sizeCategorySchema, blessuresDUneTaille);
